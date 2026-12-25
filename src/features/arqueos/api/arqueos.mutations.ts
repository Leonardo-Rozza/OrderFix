import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../../api/axios';
import { reconcileArqueoChanged } from '../../../api/cacheConsistency';
import type { Arqueo, ArqueoCierre, ArqueoInicio } from '../types';

/** Al terminar siempre se vuelve a leer: con una respuesta perdida, el conteo pudo haber entrado. */
const useArqueoMutation = <T>(enviar: (datos: T) => Promise<Arqueo>) => {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: enviar, onSettled: () => { void reconcileArqueoChanged(queryClient); } });
};

export const useEmpezarCajaMutation = () =>
  useArqueoMutation(async (inicio: ArqueoInicio) => (await apiClient.post<Arqueo>('/arqueos/inicio', inicio)).data);

export const useCerrarCajaMutation = () =>
  useArqueoMutation(async (cierre: ArqueoCierre) => (await apiClient.post<Arqueo>('/arqueos', cierre)).data);

export const useAnularArqueoMutation = () =>
  useArqueoMutation(async ({ id, motivo }: { id: number; motivo: string }) =>
    (await apiClient.post<Arqueo>(`/arqueos/${id}/anulacion`, { motivo })).data);
