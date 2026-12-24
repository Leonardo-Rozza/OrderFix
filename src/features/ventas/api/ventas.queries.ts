import { keepPreviousData, queryOptions, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { apiClient } from '../../../api/axios';
import { inventarioListQueryOptions, useInventarioQuery } from '../../../api/queries/inventario.queries';
import { queryKeys } from '../../../api/queryKeys';
import type { Page } from '../../../api/pagination';
import type { Articulo } from '../../../types';
import type { Venta, VentasParams } from '../types';

export const ventasListQueryOptions = (params: VentasParams) => queryOptions({
  queryKey: queryKeys.ventas.list(params),
  queryFn: async () => {
    const { data } = await apiClient.get<Page<Venta>>('/ventas', { params, errorMode: 'inline' });
    return data;
  },
});

export const useVentasQuery = (params: VentasParams, enabled = true) => useQuery({
  ...ventasListQueryOptions(params),
  enabled,
  placeholderData: keepPreviousData,
});

/** Artículos a la vista para vender: los primeros por nombre, o los que coinciden con la búsqueda. */
export const VENDIBLES_SIZE = 24;
export const useVendiblesQuery = (q: string) => useInventarioQuery({ q, page: 0, size: VENDIBLES_SIZE, sort: 'nombre,asc' });

/** Lecturas puntuales del inventario mientras se vende, siempre frescas: el stock cambia. */
export const useLecturaDeArticulos = () => {
  const queryClient = useQueryClient();
  /** Lo que coincide con lo escrito o escaneado: el código exacto gana; si no, la única coincidencia. */
  const encontrar = useCallback(async (texto: string): Promise<{ articulo: Articulo | null; coincidencias: number }> => {
    const { content } = await queryClient.fetchQuery({
      ...inventarioListQueryOptions({ q: texto, page: 0, size: 50, sort: 'nombre,asc' }, 'inline'), staleTime: 0,
    });
    const exacto = content.find((articulo) => articulo.sku?.trim().toLowerCase() === texto.toLowerCase());
    return { articulo: exacto ?? (content.length === 1 ? content[0] : null), coincidencias: content.length };
  }, [queryClient]);
  const leer = useCallback((id: number) => queryClient.fetchQuery({
    queryKey: queryKeys.inventario.detail(id),
    queryFn: async () => (await apiClient.get<Articulo>(`/inventario/${id}`, { errorMode: 'inline' })).data,
    staleTime: 0,
  }), [queryClient]);
  return { encontrar, leer };
};
