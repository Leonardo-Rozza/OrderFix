import { keepPreviousData, queryOptions, useQuery } from '@tanstack/react-query';
import { apiClient } from '../../../api/axios';
import { requirePageMeta, type Page } from '../../../api/pagination';
import { queryKeys } from '../../../api/queryKeys';
import { LIST_GC_TIME } from '../../../config/lists';
import type { AvisoPendiente } from '../types';

export interface AvisosPendientesParams {
  page: number;
  size: number;
}

const fetchAvisosPendientes = async (
  { page, size }: AvisosPendientesParams,
  signal?: AbortSignal,
): Promise<Page<AvisoPendiente> & { page: NonNullable<Page<AvisoPendiente>['page']> }> => {
  const { data } = await apiClient.get<Page<AvisoPendiente>>('/reparaciones/avisos-pendientes', {
    params: { page, size },
    signal,
    errorMode: 'inline',
  });
  return { ...data, page: requirePageMeta(data) };
};

export const avisosPendientesQueryOptions = (params: AvisosPendientesParams) => queryOptions({
  queryKey: queryKeys.reparaciones.avisosList(params),
  queryFn: ({ signal }) => fetchAvisosPendientes(params, signal),
  gcTime: LIST_GC_TIME,
});

/** Clientes a los que todavía hay que avisar, los que esperan hace más tiempo primero. */
export const useAvisosPendientesQuery = (params: AvisosPendientesParams) =>
  useQuery({ ...avisosPendientesQueryOptions(params), placeholderData: keepPreviousData });
