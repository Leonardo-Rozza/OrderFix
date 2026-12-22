import { useEffect, useRef, useState } from 'react';
import { FASES, getEstadoMeta } from '../../../config/estados';
import { useCambiarEstadoMutation } from '../api/reparaciones.mutations';
import type { CambioEstado } from '../components/CambioEstadoModal';
import type { AvisoTransicion } from '../components/ReparacionesAvisos';
import { ordenLabel, transicionesDe } from '../reparacion';
import { useVueloEtiqueta } from './useVueloEtiqueta';
import type { EstadoReparacion, Reparacion } from '../types';

/**
 * Cambios de estado desde el tablero y la lista: un solo pedido a la vez
 * (candado), diálogo de cambio, aviso de destino y foco en ese aviso.
 */
export const useTransicionDeEstado = () => {
  const cambiarEstado = useCambiarEstadoMutation();
  const prepararVuelo = useVueloEtiqueta();
  const transitionLock = useRef(false);
  const [transitionInFlight, setTransitionInFlight] = useState(false);
  const transitionPending = cambiarEstado.isPending || transitionInFlight;
  const [changing, setChanging] = useState<{ reparacion: Reparacion; estadoInicial?: EstadoReparacion } | null>(null);
  const [transitionNotice, setTransitionNotice] = useState<AvisoTransicion | null>(null);
  const noticeRef = useRef<HTMLButtonElement>(null);
  /** Orden recién entregada: la pantalla puede ofrecer la foto de entrega. */
  const [entregadaId, setEntregadaId] = useState<number | null>(null);

  useEffect(() => {
    // La respuesta puede llegar mientras se completa otro formulario.
    // El aviso no debe sacar el foco de un diálogo ni recuperarlo al cerrarlo.
    if (transitionNotice && !document.querySelector('[role="dialog"][aria-modal="true"]')) {
      noticeRef.current?.focus();
    }
  }, [transitionNotice]);

  const requestStateChange = (reparacion: Reparacion, { estado, precioFinal }: CambioEstado) => {
    if (transitionLock.current || cambiarEstado.isPending) return;
    transitionLock.current = true;
    setTransitionInFlight(true);
    // Reads where the card is now: after the refetch it is gone.
    const volar = prepararVuelo(reparacion.id, reparacion.estado, estado);
    cambiarEstado.mutate(
      {
        id: reparacion.id,
        estado,
        precioFinal,
      },
      {
        onSuccess: () => {
          setChanging(null);
          if (estado === 'ENTREGADO') setEntregadaId(reparacion.id);
          const destination = FASES.find((item) => item.estados.includes(estado));
          if (destination) setTransitionNotice({ order: ordenLabel(reparacion), fase: destination, estado });
          volar();
        },
        onSettled: () => {
          transitionLock.current = false;
          setTransitionInFlight(false);
        },
      },
    );
  };
  const chooseState = (r: Reparacion, estadoInicial?: EstadoReparacion) => {
    setTransitionNotice(null);
    setChanging({ reparacion: r, estadoInicial });
  };
  const advance = (r: Reparacion) => {
    if (transitionLock.current || cambiarEstado.isPending) return;
    const next = getEstadoMeta(r.estado).next;
    if (!next || !transicionesDe(r).includes(next)) return;
    // Entregar pide precio final y confirmar saldo: se resuelve en el diálogo de cambio de estado.
    if (next === 'ENTREGADO') chooseState(r, next);
    else requestStateChange(r, { estado: next });
  };

  return {
    changing,
    cerrarCambio: () => setChanging(null),
    transitionNotice,
    cerrarAviso: () => setTransitionNotice(null),
    noticeRef,
    entregadaId,
    cerrarEntrega: () => setEntregadaId(null),
    transitionPending,
    requestStateChange,
    chooseState,
    advance,
  };
};
