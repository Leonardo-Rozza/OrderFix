import type { Dispatch, RefObject, SetStateAction } from 'react';
import type { UseFormSetError, UseFormSetValue } from 'react-hook-form';
import {
  useCreateReparacionMutation,
  useIngresoRapidoMutation,
  useUpdateReparacionMutation,
} from '../api/reparaciones.mutations';
import {
  cambioDeTecnico,
  marcarCamposDelServidor,
  ordenTrabajo,
  payloadDeAlta,
  payloadDeEdicion,
  payloadDeIngresoRapido,
} from '../reparacionForm';
import type { ReparacionFormData } from '../schemas';
import type { Reparacion, ReparacionCredenciales } from '../types';

export interface PhotoTarget {
  id: number;
  created: boolean;
}

interface Options {
  editing: Reparacion | null;
  credenciales?: ReparacionCredenciales;
  /** Sólo un administrador con la lista de técnicos cargada puede reasignar. */
  puedeAsignarTecnico: boolean;
  uploadingPhotos: boolean;
  /** Hay fotos elegidas para subir una vez guardada la orden. */
  hayFotos: boolean;
  photoTarget: PhotoTarget | null;
  setPhotoTarget: Dispatch<SetStateAction<PhotoTarget | null>>;
  setErrorGeneral: Dispatch<SetStateAction<string | null>>;
  setValue: UseFormSetValue<ReparacionFormData>;
  setError: UseFormSetError<ReparacionFormData>;
  detallesRef: RefObject<HTMLDetailsElement | null>;
  onCreated?: (reparacionId: number) => void;
  onLimpiarCredenciales?: () => void;
  onRefetchCredenciales?: () => Promise<ReparacionCredenciales>;
}

/**
 * Guarda el formulario de reparación por la vía que corresponde: edición,
 * ingreso rápido (cliente + equipo nuevos) o alta sobre un equipo existente.
 */
export const useGuardarReparacion = ({
  editing,
  credenciales,
  puedeAsignarTecnico,
  uploadingPhotos,
  hayFotos,
  photoTarget,
  setPhotoTarget,
  setErrorGeneral,
  setValue,
  setError,
  detallesRef,
  onCreated,
  onLimpiarCredenciales,
  onRefetchCredenciales,
}: Options) => {
  const createMutation = useCreateReparacionMutation();
  const updateMutation = useUpdateReparacionMutation();
  const ingresoRapido = useIngresoRapidoMutation();

  const saving = createMutation.isPending
    || updateMutation.isPending
    || ingresoRapido.isPending;
  const blocking = saving || uploadingPhotos;

  const finishSaved = (id: number, created: boolean, commitAndClose: () => void) => {
    if (hayFotos) {
      setPhotoTarget({ id, created });
      return;
    }
    commitAndClose();
    if (created) onCreated?.(id);
  };

  const guardar = async (data: ReparacionFormData, commitAndClose: () => void) => {
    // El botón externo queda deshabilitado, pero este guard también cubre un
    // submit implícito por Enter mientras el input de archivos sigue trabajando.
    if (blocking || photoTarget) return;
    setErrorGeneral(null);

    const eliminaCredenciales = data.estado === 'ENTREGADO';
    if (eliminaCredenciales) {
      // También cubre un alta importada directamente como entregada.
      setValue('patronDesbloqueo', '');
      setValue('pinDesbloqueo', '');
      onLimpiarCredenciales?.();
    }

    const orden = (omitirCredenciales = false) => ordenTrabajo(
      data,
      { editing, credenciales, tecnicoId: cambioDeTecnico(data, editing, puedeAsignarTecnico) },
      omitirCredenciales,
    );
    const marcarErrores = (error: unknown) => marcarCamposDelServidor(error, setError, detallesRef, setErrorGeneral);

    // Editar reparación existente
    if (editing) {
      const entregando = editing.estado !== 'ENTREGADO' && data.estado === 'ENTREGADO';
      try {
        await updateMutation.mutateAsync(payloadDeEdicion(data, editing, orden(eliminaCredenciales)));
      } catch (error) {
        marcarErrores(error);
        if (entregando && onRefetchCredenciales) {
          try {
            const restauradas = await onRefetchCredenciales();
            setValue('patronDesbloqueo', restauradas.patronDesbloqueo ?? '');
            setValue('pinDesbloqueo', restauradas.pinDesbloqueo ?? '');
          } catch {
            // El GET ya informa su propio error. Mantener los campos vacíos es
            // la degradación segura si tampoco se pudo restaurar el detalle.
          }
        }
        return;
      }
      finishSaved(editing.id, false, commitAndClose);
      return;
    }

    // Cliente + equipo nuevos: un solo request crea cliente, equipo y reparación con todos los
    // detalles de la orden, en una transacción. Si falla no queda nada a medias: se corrige y se reenvía.
    if (data.modo === 'nuevo') {
      try {
        const res = await ingresoRapido.mutateAsync(payloadDeIngresoRapido(data, orden()));
        finishSaved(res.reparacion.id, true, commitAndClose);
      } catch (error) {
        marcarErrores(error);
      }
      return;
    }

    // Equipo existente: alta normal con todos los campos
    try {
      const created = await createMutation.mutateAsync(payloadDeAlta(data, orden(eliminaCredenciales)));
      finishSaved(created.id, true, commitAndClose);
    } catch (error) {
      marcarErrores(error);
    }
  };

  return { guardar, saving, blocking };
};
