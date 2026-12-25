import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiClient } from '../../../api/axios';
import type { Page } from '../../../api/pagination';
import { queryKeys } from '../../../api/queryKeys';
import type { Arqueo, CajaActual } from '../types';

/** Siempre se vuelve a leer al entrar: otra persona pudo cobrar o cerrar desde otro equipo. */
export const useCajaActualQuery = (enabled: boolean) => useQuery({
  queryKey: queryKeys.arqueos.actual,
  queryFn: async () => (await apiClient.get<CajaActual>('/arqueos/actual', { errorMode: 'inline' })).data,
  enabled,
  staleTime: 0,
});

export const useArqueosQuery = (params: { page: number; size: number }) => useQuery({
  queryKey: queryKeys.arqueos.list(params),
  queryFn: async () => (await apiClient.get<Page<Arqueo>>('/arqueos', { params, errorMode: 'inline' })).data,
  placeholderData: keepPreviousData,
  staleTime: 0,
});
