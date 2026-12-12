import { useQuery, keepPreviousData, queryOptions } from '@tanstack/react-query';
import { apiClient } from '../axios';
import { unwrapList, toQueryParams, FETCH_ALL_PARAMS, type Page, type ListParams } from '../pagination';
import { queryKeys } from '../queryKeys';
import type { Repuesto } from '../../types';
import { LIST_GC_TIME } from '../../config/lists';

// Listado de repuestos paginado + búsqueda (server-side)
const fetchRepuestos = async (params: ListParams, errorMode?: 'inline'): Promise<Page<Repuesto>> => {
  const { data } = await apiClient.get<Page<Repuesto>>('/repuestos', { params: toQueryParams(params), errorMode });
  return data;
};

/** Definición única del listado; la precarga pasa `inline` para que un fallo no muestre toast. */
export const repuestosListQueryOptions = (params: ListParams, errorMode?: 'inline') => queryOptions({
  queryKey: queryKeys.repuestos.list(params),
  queryFn: () => fetchRepuestos(params, errorMode),
  gcTime: LIST_GC_TIME,
});

export const useRepuestosQuery = (params: ListParams) => {
  return useQuery({
    ...repuestosListQueryOptions(params),
    placeholderData: keepPreviousData,
  });
};

// Obtener un repuesto por ID
const fetchRepuestoById = async (id: number): Promise<Repuesto> => {
  const { data } = await apiClient.get<Repuesto>(`/repuestos/${id}`);
  return data;
};

// Hook para obtener un repuesto por ID
export const useRepuestoQuery = (id: number) => {
  return useQuery({
    queryKey: queryKeys.repuestos.detail(id),
    queryFn: () => fetchRepuestoById(id),
    enabled: !!id,
  });
};

// Obtener repuestos de una reparación (la respuesta puede venir paginada)
const fetchRepuestosPorReparacion = async (reparacionId: number): Promise<Repuesto[]> => {
  const { data } = await apiClient.get<Repuesto[] | Page<Repuesto>>(`/repuestos/reparacion/${reparacionId}`, {
    params: FETCH_ALL_PARAMS,
  });
  return unwrapList(data);
};

// Hook para obtener repuestos por reparación
export const useRepuestosPorReparacionQuery = (reparacionId: number | undefined) => {
  return useQuery({
    queryKey: queryKeys.repuestos.byReparacion(reparacionId),
    queryFn: () => fetchRepuestosPorReparacion(reparacionId as number),
    enabled: !!reparacionId,
  });
};
