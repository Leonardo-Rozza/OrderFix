/**
 * Valores iniciales de los listados. La página y la precarga de la sección los
 * leen de acá: si difirieran, la precarga escribiría otra clave de caché y la
 * página volvería a pedir lo mismo.
 */
export const LIST_PAGE_SIZE = 20;
export const CLIENTES_DEFAULT_SORT = 'nombre,asc';
export const INVENTARIO_DEFAULT_SORT = 'nombre,asc';
export const EQUIPOS_DEFAULT_SORT = 'id,desc';
export const REPARACIONES_DEFAULT_SORT = 'id,desc';
export const BOARD_PAGE_SIZE = 20;
export const BOARD_SORT = 'id,desc';
/** El Inicio sólo necesita el total de clientes que devuelve la metadata. */
export const DASHBOARD_CLIENTES_PARAMS = { page: 0, size: 1 } as const;

/** Los listados de uso diario se conservan 30 minutos sin observadores (el resto usa el valor por defecto). */
export const LIST_GC_TIME = 30 * 60 * 1000;
