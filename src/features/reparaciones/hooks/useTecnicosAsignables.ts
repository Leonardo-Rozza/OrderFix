import { useUsuariosQuery } from '../../../api/queries/usuarios.queries';
import type { TecnicosAsignables } from '../components/ReparacionFormDetallesIngreso';
import type { Reparacion } from '../types';

/**
 * Técnicos que se pueden asignar a la orden (sólo los pide un administrador).
 * Si la orden ya tiene un técnico que dejó de estar activo, se conserva como opción deshabilitada.
 */
export const useTecnicosAsignables = (isAdmin: boolean, editing: Reparacion | null): TecnicosAsignables => {
  const { data: tecnicos = [], isPending, isError } = useUsuariosQuery(isAdmin);
  const activos = tecnicos.filter((tecnico) => tecnico.active);
  const historico = editing?.tecnicoId && !activos.some((tecnico) => tecnico.id === editing.tecnicoId)
    ? {
        id: editing.tecnicoId,
        nombre: tecnicos.find((tecnico) => tecnico.id === editing.tecnicoId)?.username
          ?? editing.tecnicoNombre ?? `Técnico #${editing.tecnicoId}`,
        inactivo: tecnicos.some((tecnico) => tecnico.id === editing.tecnicoId && !tecnico.active),
      }
    : undefined;

  return { activos, historico, pending: isPending, error: isError };
};
