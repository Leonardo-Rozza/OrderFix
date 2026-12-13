import { useQuery, keepPreviousData, queryOptions } from '@tanstack/react-query';
import { apiClient } from '../../../api/axios';
import {
  requirePageMeta,
  toQueryParams,
  type Page,
  type ListParams,
} from '../../../api/pagination';
import { queryKeys } from '../../../api/queryKeys';
import type { Cliente } from '../types';
import type { AsyncComboboxSource } from '../../../components/AsyncCombobox';
import { LIST_GC_TIME } from '../../../config/lists';

const CLIENTES_OPTIONS_SORT = 'nombre,asc';

/** Fuente remota del selector; cada página se transforma antes de entrar al cache. */
export const clientesOptionsSource = {
  queryKey: ({ query, size }) => queryKeys.clientes.optionSearch({
    q: query.trim(),
    size,
    sort: CLIENTES_OPTIONS_SORT,
  }),
  loadPage: async ({ query, page, size, signal }) => {
    const { data } = await apiClient.get<Page<Cliente>>('/clientes', {
      params: toQueryParams({
        q: query,
        page,
        size,
        sort: CLIENTES_OPTIONS_SORT,
      }),
      signal,
      errorMode: 'inline',
    });

    return {
      options: data.content.map((cliente) => ({
        value: cliente.id,
        label: `${cliente.nombre} ${cliente.apellido}`.trim(),
        sublabel: cliente.telefono || undefined,
      })),
      page: requirePageMeta(data),
    };
  },
} satisfies AsyncComboboxSource;

// Listado paginado + búsqueda (server-side)
const fetchClientes = async (params: ListParams): Promise<Page<Cliente>> => {
  // Inicio y Clientes muestran el fallo y el reintento en la propia página.
  const { data } = await apiClient.get<Page<Cliente>>('/clientes', { params: toQueryParams(params), errorMode: 'inline' });
  return data;
};

/** Definición única del listado: la comparten el hook y la precarga de la sección. */
export const clientesListQueryOptions = (params: ListParams) => queryOptions({
  queryKey: queryKeys.clientes.list(params),
  queryFn: () => fetchClientes(params),
  gcTime: LIST_GC_TIME,
});

export const useClientesQuery = (params: ListParams) => {
  return useQuery({
    ...clientesListQueryOptions(params),
    placeholderData: keepPreviousData,
  });
};

// Cliente por ID
const fetchClienteById = async (id: number): Promise<Cliente> => {
  const { data } = await apiClient.get<Cliente>(`/clientes/${id}`);
  return data;
};

export const useClienteQuery = (id: number) => {
  return useQuery({
    queryKey: queryKeys.clientes.detail(id),
    queryFn: () => fetchClienteById(id),
    enabled: !!id,
  });
};
