import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../../api/axios';
import type { EstadoReparacion, IngresoRapidoRequest, IngresoRapidoResponse, Reparacion, ReparacionCreate, ReparacionUpdate } from '../types';
import { getErrorMessage, showError, showSuccess } from '../../../utils/toast';
import {
  reconcileReparacionChanged,
  reconcileReparacionDeleted,
} from '../../../api/cacheConsistency';
import { queryKeys } from '../../../api/queryKeys';

// Crear reparación
const createReparacion = async (reparacion: ReparacionCreate): Promise<Reparacion> => {
  const { data } = await apiClient.post<Reparacion>('/reparaciones', reparacion);
  return data;
};

// Carga rápida: crea cliente + equipo + reparación en un solo paso
const ingresoRapido = async (payload: IngresoRapidoRequest): Promise<IngresoRapidoResponse> => {
  const { data } = await apiClient.post<IngresoRapidoResponse>('/reparaciones/ingreso-rapido', payload);
  return data;
};

// Actualizar reparación
const updateReparacion = async (reparacion: ReparacionUpdate): Promise<Reparacion> => {
  const { id, ...updateData } = reparacion;
  const { data } = await apiClient.put<Reparacion>(`/reparaciones/${id}`, updateData);
  return data;
};

interface CambioEstado {
  id: number;
  estado: EstadoReparacion;
  /** Al entregar sin precio final cargado: se guarda junto con el estado, en el mismo request. */
  precioFinal?: number;
  /** Sólo al cancelar: repuestos del inventario cuyo stock NO vuelve. Sin lista, todos vuelven. */
  repuestosSinDevolver?: number[];
}

// Cambiar el estado: PATCH { estado, precioFinal?, repuestosSinDevolver? } (cada campo sólo viaja si hay algo que decir).
const cambiarEstado = async ({ id, estado, precioFinal, repuestosSinDevolver }: CambioEstado): Promise<Reparacion> => {
  const body = {
    estado,
    ...(precioFinal === undefined ? {} : { precioFinal }),
    ...(repuestosSinDevolver && repuestosSinDevolver.length > 0 ? { repuestosSinDevolver } : {}),
  };
  const { data } = await apiClient.patch<Reparacion>(`/reparaciones/${id}/estado`, body);
  return data;
};

// Eliminar reparación
const deleteReparacion = async (id: number): Promise<void> => {
  await apiClient.delete(`/reparaciones/${id}`);
};

// Hook para crear reparación
export const useCreateReparacionMutation = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: createReparacion,
    onSuccess: async (data) => {
      await reconcileReparacionChanged(queryClient, {
        reparacionId: data.id,
        reparacion: data,
        consumo: true,
      });
      showSuccess('Reparación creada');
    },
    onError: (error) => {
      showError(getErrorMessage(error, 'No se pudo crear la reparación'));
    },
  });
};

/** Aviso de éxito del ingreso rápido: aclara cuando la orden se sumó a un cliente que ya existía. */
export const mensajeIngresoRapido = (data: IngresoRapidoResponse): string => {
  if (data.clienteNuevo) return 'Reparación y cliente creados';
  const nombre = `${data.reparacion.clienteNombre ?? ''} ${data.reparacion.clienteApellido ?? ''}`.trim();
  return `Reparación creada. Se agregó al cliente que ya tenías con ese teléfono${nombre ? `: ${nombre}` : ''}.`;
};

// Hook para la carga rápida: cliente + equipo + reparación con todos sus detalles, en un solo request
export const useIngresoRapidoMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ingresoRapido,
    onSuccess: async (data) => {
      await reconcileReparacionChanged(queryClient, {
        reparacionId: data.reparacion.id,
        reparacion: data.reparacion,
        consumo: true,
      });
      showSuccess(mensajeIngresoRapido(data));
    },
    onError: (error) => {
      showError(getErrorMessage(error, 'No se pudo crear la reparación'));
    },
  });
};

// Hook para actualizar reparación
export const useUpdateReparacionMutation = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: updateReparacion,
    onSuccess: async (data) => {
      await reconcileReparacionChanged(queryClient, {
        reparacionId: data.id,
        reparacion: data,
        equipoChanged: true,
      });
      showSuccess('Reparación actualizada');
    },
    onError: (error) => {
      showError(getErrorMessage(error, 'No se pudo actualizar la reparación'));
    },
  });
};

// Hook para cambiar el estado de una reparación. La respuesta del servidor es la
// única que cambia la caché: las páginas filtradas conservan su membresía hasta
// que el refetch confirmado actualiza origen, destino y totales.
export const useCambiarEstadoMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: cambiarEstado,
    onError: (error) => {
      showError(getErrorMessage(error, 'No se pudo cambiar el estado'));
    },
    onSuccess: async (data) => {
      await reconcileReparacionChanged(queryClient, {
        reparacionId: data.id,
        reparacion: data,
      });
      // Cancelar devuelve stock al inventario y marca los repuestos como devueltos.
      if (data.estado === 'CANCELADO') {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: queryKeys.repuestos.all }),
          queryClient.invalidateQueries({ queryKey: queryKeys.repuestos.details }),
          queryClient.invalidateQueries({ queryKey: queryKeys.inventario.all }),
        ]);
      }
      showSuccess('Estado actualizado');
    },
  });
};

// Hook para eliminar reparación
export const useDeleteReparacionMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteReparacion,
    onSuccess: async (_data, id) => {
      await reconcileReparacionDeleted(queryClient, id);
      showSuccess('Reparación eliminada');
    },
    onError: (error) => {
      showError(getErrorMessage(error, 'No se pudo eliminar la reparación'));
    },
  });
};

// Reclamo en garantía: crea una reparación nueva vinculada al original
// (mismo equipo, esGarantia, sin precio; no consume cupo del plan FREE)
const crearReclamoGarantia = async (params: { id: number; descripcionProblema: string }): Promise<Reparacion> => {
  const { data } = await apiClient.post<Reparacion>(`/reparaciones/${params.id}/garantia`, {
    descripcionProblema: params.descripcionProblema,
  });
  return data;
};

export const useReclamoGarantiaMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: crearReclamoGarantia,
    onSuccess: async (data, variables) => {
      await Promise.all([
        reconcileReparacionChanged(queryClient, {
          reparacionId: data.id,
          reparacion: data,
        }),
        queryClient.invalidateQueries({ queryKey: queryKeys.reparaciones.detail(variables.id) }),
      ]);
      showSuccess('Reclamo en garantía creado');
    },
    onError: (error) => {
      showError(getErrorMessage(error, 'No se pudo crear el reclamo en garantía'));
    },
  });
};
