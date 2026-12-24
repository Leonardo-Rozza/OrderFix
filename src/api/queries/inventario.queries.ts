import { useQuery, keepPreviousData, queryOptions } from '@tanstack/react-query';
import { apiClient } from '../axios';
import {
  requirePageMeta,
  toQueryParams,
  type Page,
  type ListParams,
} from '../pagination';
import { queryKeys } from '../queryKeys';
import type { Articulo, CategoriaArticulos, MovimientoStock } from '../../types';
import type { AsyncComboboxSource } from '../../components/AsyncCombobox';
import { formatMoney } from '../../utils/format';

export type ArticuloOptionMeta = Pick<Articulo, 'nombre' | 'precio' | 'stock' | 'costo'>;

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
          costo: articulo.costo,
        },
      })),
      page: requirePageMeta(data),
    };
  },
} satisfies AsyncComboboxSource<number, ArticuloOptionMeta>;

/** Listado paginado; `archivados` pide sólo los archivados (sin él, sólo los activos). */
export interface InventarioListParams extends ListParams {
  archivados?: boolean;
  /** Solo los que todavía no tienen categoría. */
  sinCategoria?: boolean;
}

// Listado de inventario paginado + búsqueda (server-side)
const fetchInventario = async (params: InventarioListParams, errorMode?: 'inline'): Promise<Page<Articulo>> => {
  const { data } = await apiClient.get<Page<Articulo>>('/inventario', {
    params: { ...toQueryParams(params), ...(params.archivados ? { archivados: true } : {}), ...(params.sinCategoria ? { sinCategoria: true } : {}) },
    errorMode,
  });
  return data;
};

/** Definición única del listado; la precarga pasa `inline` para que un fallo no muestre toast. */
export const inventarioListQueryOptions = (params: InventarioListParams, errorMode?: 'inline') => queryOptions({
  queryKey: queryKeys.inventario.list(params),
  queryFn: () => fetchInventario(params, errorMode),
});

export const useInventarioQuery = (params: InventarioListParams, enabled = true) => {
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

/** Categorías en uso, para no escribir la misma de dos maneras. Un fallo no molesta: se puede escribir igual. */
export const useCategoriasQuery = (enabled = true) => useQuery({
  queryKey: queryKeys.inventario.categorias,
  queryFn: async () => {
    const { data } = await apiClient.get<CategoriaArticulos[]>('/inventario/categorias', { errorMode: 'inline' });
    return data;
  },
  enabled,
});

/** Artículos activos con stock bajo: lista corta y sin paginar (el backend no la pagina). */
export const useStockBajoQuery = (enabled = true) => useQuery({
  queryKey: queryKeys.inventario.stockBajo,
  queryFn: async () => {
    const { data } = await apiClient.get<Articulo[]>('/inventario/stock-bajo');
    return data;
  },
  enabled,
});

/** Artículos activos cuyo precio quedó atrasado respecto del sugerido (solo administradores). Lista corta, sin paginar. */
export const useArticulosPreciosAtrasadosQuery = (enabled = true) => useQuery({
  queryKey: queryKeys.inventario.preciosAtrasados,
  queryFn: async () => {
    const { data } = await apiClient.get<Articulo[]>('/inventario/precios-atrasados');
    return data;
  },
  enabled,
});

export const MOVIMIENTOS_PAGE_SIZE = 10;

/** Historial de stock de un artículo, del más nuevo al más viejo. */
export const useMovimientosQuery = (id: number | undefined, page: number, size = MOVIMIENTOS_PAGE_SIZE) => useQuery({
  queryKey: queryKeys.inventario.movimientos(id, { page, size }),
  queryFn: async () => {
    const { data } = await apiClient.get<Page<MovimientoStock>>(`/inventario/${id}/movimientos`, {
      params: { page, size },
      errorMode: 'inline',
    });
    return data;
  },
  enabled: id !== undefined,
  placeholderData: keepPreviousData,
});
