import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiClient } from '../../../api/axios';
import type { Page } from '../../../api/pagination';
import { queryKeys } from '../../../api/queryKeys';
import type { Salida, SalidasParams, SalidasResumen } from '../types';

export const useSalidasQuery = (params: SalidasParams) => useQuery({
  queryKey: queryKeys.salidas.list(params),
  queryFn: async () => (await apiClient.get<Page<Salida>>('/salidas', { params, errorMode: 'inline' })).data,
  placeholderData: keepPreviousData,
});

/** Totales del período; solo para el titular, porque incluyen sueldos y retiros. */
export const useSalidasResumenQuery = (periodo: { desde: string; hasta: string }, enabled: boolean) => useQuery({
  queryKey: queryKeys.salidas.resumen(periodo),
  queryFn: async () => (await apiClient.get<SalidasResumen>('/salidas/resumen', { params: periodo, errorMode: 'inline' })).data,
  enabled,
});
