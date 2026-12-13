import { ESTADOS_LIST, FASES } from '../../config/estados';
import type { UseListParamsOptions } from '../../hooks/useListParams';
import {
  composeSearchParamsNormalizers,
  normalizeEnumParam,
  normalizeFlagParam,
} from '../../lib/urlSearchParams';
import { LIST_PAGE_SIZE, REPARACIONES_DEFAULT_SORT } from '../../config/lists';
import type { EstadoReparacion } from './types';

export type Vista = 'board' | 'list';
export type Filtro = EstadoReparacion | 'TODOS';

export const REPARACION_SORT_OPTIONS = [
  { value: 'id,desc', label: 'Más recientes' },
  { value: 'fechaIngreso,desc', label: 'Ingreso reciente' },
  { value: 'precioFinal,desc', label: 'Mayor precio' },
  { value: 'estado,asc', label: 'Estado' },
];

export const REPARACION_VISTAS: readonly Vista[] = ['board', 'list'];
const REPARACION_FILTROS: readonly Filtro[] = [
  'TODOS',
  ...ESTADOS_LIST.map(({ key }) => key),
];

const normalizeReparacionParams = composeSearchParamsNormalizers(
(params) => {
  const vista = params.get('vista');
  // Una elección explícita prevalece sobre el valor responsive, también board.
  if (REPARACION_VISTAS.includes(vista as Vista)) params.set('vista', vista!);
  else params.delete('vista');
},
(params) => { normalizeEnumParam(params, 'etapa', FASES.map(({ key }) => key), 'INGRESO'); },
(params) => { normalizeEnumParam(params, 'estado', REPARACION_FILTROS, 'TODOS'); },
(params) => { normalizeFlagParam(params, 'nuevo'); },
);

export const REPARACION_LIST_PARAMS = {
size: LIST_PAGE_SIZE,
defaultSort: REPARACIONES_DEFAULT_SORT,
allowedSorts: REPARACION_SORT_OPTIONS.map(({ value }) => value),
normalizeParams: normalizeReparacionParams,
} satisfies UseListParamsOptions;
