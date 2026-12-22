import { useRef, useState } from 'react';
import { useCambiarEstadoMutation } from '../api/reparaciones.mutations';
import type { CambioEstado } from '../components/CambioEstadoModal';
import type { EstadoReparacion, Reparacion } from '../types';

interface Options {
  /** Indefinida mientras la orden carga: no hay nada que cambiar. */
  reparacion: Reparacion | undefined;
  /** Vacía los secretos locales antes de entregar. */
  limpiarCredenciales: () => void;
  /** Vuelve a leer el detalle autenticado para restaurar los secretos si la entrega falla. */
  refetchCredenciales: () => Promise<unknown>;
  /** Se ejecuta cuando el backend confirma el cambio. */
  onSuccess: (estado: EstadoReparacion) => void;
}

/**
 * Cambio de estado con candado: ignora un segundo pedido mientras hay uno en
 * vuelo y no repite el estado actual. Entregar vacía y, si falla, restaura las
 * credenciales desde el servidor (nunca desde cache).
 */
export const useCambiarEstadoSeguro = ({
  reparacion,
  limpiarCredenciales,
  refetchCredenciales,
  onSuccess,
}: Options) => {
  const cambiarEstado = useCambiarEstadoMutation();
  const estadoTransitionLock = useRef(false);
  const [estadoTransitionInFlight, setEstadoTransitionInFlight] = useState(false);

  const cambiarEstadoSeguro = ({ estado, precioFinal, repuestosSinDevolver }: CambioEstado) => {
    if (
      !reparacion ||
      estado === reparacion.estado ||
      cambiarEstado.isPending ||
      estadoTransitionLock.current
    ) return;

    estadoTransitionLock.current = true;
    setEstadoTransitionInFlight(true);
    const entregando = estado === 'ENTREGADO';
    if (entregando) limpiarCredenciales();
    cambiarEstado.mutate(
      {
        id: reparacion.id,
        estado,
        precioFinal,
        repuestosSinDevolver,
      },
      {
        onSuccess: () => onSuccess(estado),
        onError: () => {
          if (!entregando) return;
          // El rollback de secretos nunca usa una snapshot en cache: vuelve a
          // leer el detalle autenticado. El interceptor informa si también falla.
          void refetchCredenciales().catch(() => undefined);
        },
        onSettled: () => {
          estadoTransitionLock.current = false;
          setEstadoTransitionInFlight(false);
        },
      },
    );
  };

  return {
    cambiarEstadoSeguro,
    /** Mutation en vuelo (la usan los diálogos con `loading`). */
    mutationPending: cambiarEstado.isPending,
    /** Pedido en vuelo o mutation pendiente: deshabilita los controles de estado. */
    pending: estadoTransitionInFlight || cambiarEstado.isPending,
  };
};
