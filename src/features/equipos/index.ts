// API pública de la funcionalidad Equipos. Las páginas se cargan con `lazy` desde `router/pages.ts`.
export type { Equipo, EquipoCreate, EquipoUpdate, TipoEquipo } from './types';
export {
  equiposListQueryOptions,
  equiposOptionsSource,
  useEquipoQuery,
  useEquiposPorClienteQuery,
  useEquiposQuery,
} from './api/equipos.queries';
export { EquipoFormModal } from './components/EquipoFormModal';
export { MarcaModeloFields } from './components/MarcaModeloFields';
export { AYUDA_ACCESO_EQUIPO, TIPOS_EQUIPO, TIPO_EQUIPO_LABEL, tipoEquipoLabel } from './tipos';
export {
  useCreateEquipoMutation,
  useDeleteEquipoMutation,
  useUpdateEquipoMutation,
} from './api/equipos.mutations';
