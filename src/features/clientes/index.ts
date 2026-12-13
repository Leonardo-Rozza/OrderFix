// API pública de la funcionalidad Clientes. Las páginas se cargan con `lazy` desde `router/pages.ts`.
export type { Cliente, ClienteCreate, ClienteUpdate } from './types';
export {
  clientesListQueryOptions,
  clientesOptionsSource,
  useClienteQuery,
  useClientesQuery,
} from './api/clientes.queries';
export {
  useCreateClienteMutation,
  useDeleteClienteMutation,
  useUpdateClienteMutation,
} from './api/clientes.mutations';
