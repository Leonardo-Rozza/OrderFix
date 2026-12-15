import { useQuery, keepPreviousData, queryOptions } from '@tanstack/react-query';
import { apiClient } from '../axios';
import {
  requirePageMeta,
  toQueryParams,
  type Page,
  type ListParams,
} from '../pagination';
import { queryKeys } from '../queryKeys';
import type { Articulo } from '../../types';
import type { AsyncComboboxSource } from '../../components/AsyncCombobox';
import { formatMoney } from '../../utils/format';

export type ArticuloOptionMeta = Pick<Articulo, 'nombre' | 'precio' | 'stock'>;

const articuloSublabel = (articulo: Articulo): string => [
  articulo.sku ? `SKU ${articulo.sku}` : undefined,
  articulo.stock > 0 ? `Stock ${articulo.stock}` : 'Sin stock',
  formatMoney(articulo.precio),
].filter(Boolean).join(' · ');

/** Fuente remota de inventario con metadata mínima para autocompletar repuestos. */
export const inventarioOptionsSource = {
  queryKey: ({ query, size }) => queryKeys.inventario.optionSearch({
    q: query.trim(),
    size,
  }),
  loadPage: async ({ query, page, size, signal }) => {
    const { data } = await apiClient.get<Page<Articulo>>('/inventario', {
      // El contrato de inventario no garantiza `sort`; no se envía uno.
      params: toQueryParams({ q: query, page, size }),
      signal,
      errorMode: 'inline',
    });

    return {
      options: data.content.map((articulo) => ({
        value: articulo.id,
        label: articulo.nombre,
        sublabel: articuloSublabel(articulo),
        // Sin stock no hay nada que descontar: se ve en la lista, pero no se puede elegir.
        disabled: articulo.stock <= 0,
        meta: {
          nombre: articulo.nombre,
          precio: articulo.precio,
          stock: articulo.stock,
        },
      })),
      page: requirePageMeta(data),
    };
  },
} satisfies AsyncComboboxSource<number, ArticuloOptionMeta>;

// Listado de inventario paginado + búsqueda (server-side)
const fetchInventario = async (params: ListParams, errorMode?: 'inline'): Promise<Page<Articulo>> => {
  const { data } = await apiClient.get<Page<Articulo>>('/inventario', { params: toQueryParams(params), errorMode });
  return data;
};

/** Definición única del listado; la precarga pasa `inline` para que un fallo no muestre toast. */
export const inventarioListQueryOptions = (params: ListParams, errorMode?: 'inline') => queryOptions({
  queryKey: queryKeys.inventario.list(params),
  queryFn: () => fetchInventario(params, errorMode),
});

export const useInventarioQuery = (params: ListParams, enabled = true) => {
  return useQuery({
    ...inventarioListQueryOptions(params),
    enabled,
    placeholderData: keepPreviousData,
  });
};

/** Un artículo por id; `enabled` en falso (sin id o sin plan PRO) no pide nada. */
export const useArticuloQuery = (id: number | null | undefined, enabled = true) => useQuery({
  queryKey: queryKeys.inventario.detail(id ?? undefined),
  queryFn: async () => {
    const { data } = await apiClient.get<Articulo>(`/inventario/${id}`, { errorMode: 'inline' });
    return data;
  },
  enabled: enabled && !!id,
});
