import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../../api/axios';
import { reconcileSalidaChanged } from '../../../api/cacheConsistency';
import type { Salida, SalidaCreate } from '../types';

/** Al terminar siempre se vuelve a leer: con una respuesta perdida, la salida pudo haber entrado. */
export const useRegistrarSalidaMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (salida: SalidaCreate) => (await apiClient.post<Salida>('/salidas', salida)).data,
    onSettled: () => { void reconcileSalidaChanged(queryClient); },
  });
};

export const useAnularSalidaMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, motivo }: { id: number; motivo: string }) =>
      (await apiClient.post<Salida>(`/salidas/${id}/anulacion`, { motivo })).data,
    onSettled: () => { void reconcileSalidaChanged(queryClient); },
  });
};
