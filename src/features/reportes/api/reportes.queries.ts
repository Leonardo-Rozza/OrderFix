import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { AsyncComboboxSource } from '../../../components/AsyncCombobox';
import { apiClient } from '../../../api/axios';
import { requirePageMeta, toQueryParams, type Page } from '../../../api/pagination';
import { queryKeys, type ReporteQueryParams, type ReposicionQueryParams } from '../../../api/queryKeys';
import type { Articulo } from '../../../types';
import type { ReporteProductos, ReposicionProductos } from '../types';

/**
 * Al cambiar un filtro queda lo anterior a la vista, atenuado, hasta que llega lo nuevo. Se vuelven a pedir cada vez
 * que se entra: otra persona pudo vender mientras tanto.
 */
export const useReporteProductosQuery = (params: ReporteQueryParams, enabled = true) => useQuery({
  queryKey: queryKeys.reportes.productos(params),
  queryFn: async () => {
    const { data } = await apiClient.get<ReporteProductos>('/reportes/productos', { params, errorMode: 'inline' });
    return data;
  },
  enabled,
  placeholderData: keepPreviousData,
  staleTime: 0,
});

export const useReposicionQuery = (params: ReposicionQueryParams, enabled = true) => useQuery({
  queryKey: queryKeys.reportes.reposicion(params),
  queryFn: async () => {
    const { data } = await apiClient.get<ReposicionProductos>('/reportes/reposicion', { params, errorMode: 'inline' });
    return data;
  },
  enabled,
  placeholderData: keepPreviousData,
  staleTime: 0,
});

/** Artículos para filtrar. A diferencia de los selectores de venta, uno sin stock también se puede elegir. */
export const articulosReporteSource = {
  queryKey: ({ query, size }) => queryKeys.reportes.articulos({ q: query.trim(), size }),
  loadPage: async ({ query, page, size, signal }) => {
    const { data } = await apiClient.get<Page<Articulo>>('/inventario', {
      params: toQueryParams({ q: query, page, size }),
      signal,
      errorMode: 'inline',
    });
    return {
      options: data.content.map(({ id, nombre, categoria }) => ({ value: id, label: nombre, sublabel: categoria ?? undefined })),
      page: requirePageMeta(data),
    };
  },
} satisfies AsyncComboboxSource;
