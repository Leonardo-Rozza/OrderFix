import type { EstadoReparacion } from '../features/reparaciones';
import type { TipoEquipo } from '../features/equipos';
import type { ListParams } from './pagination';

export interface ReparacionesQueryParams extends ListParams {
  estado?: EstadoReparacion;
}

export interface EquiposQueryParams extends ListParams {
  tipo?: TipoEquipo;
}

/** Valores estables que identifican una sesión paginada del Kanban. */
export interface ReparacionesBoardQueryParams {
  q: string;
  size: number;
  sort: string;
}

/** Parámetros estables de una búsqueda de opciones; `page` vive en pageParam. */
export interface OptionSearchParams {
  q: string;
  size: number;
  sort?: string;
}

/** Período y página del listado de ventas; sin fechas, hoy. */
export interface VentasQueryParams {
  desde?: string;
  hasta?: string;
  page: number;
  size: number;
}

/** Período, categoría y página del listado de salidas; sin fechas, hoy. */
export interface SalidasQueryParams extends VentasQueryParams {
  categoria?: string;
}

/** Producto y categoría del reporte; sin nada elegido, todos. */
export interface FiltroReporte {
  articuloId?: number;
  categoria?: string;
  sinCategoria?: true;
}

export interface ReporteQueryParams extends FiltroReporte {
  desde: string;
  hasta: string;
}

export interface ReposicionQueryParams extends FiltroReporte {
  demora: number;
}

export interface CajaQueryRange {
  desde?: string;
  hasta?: string;
}

const resumenQueryKeys = {
  all: ['recibo'] as const,
  byReparacion: (reparacionId: number | undefined) => ['recibo', reparacionId] as const,
};

/**
 * Fuente única de query keys.
 *
 * Las tuplas conservan deliberadamente la forma histórica para que migrar un
 * consumidor no cree una segunda caché ni descarte datos que ya estaban fresh.
 */
export const queryKeys = {
  perfil: {
    all: ['perfil'] as const,
  },
  suscripcion: {
    all: ['suscripcion'] as const,
  },
  dashboard: {
    all: ['dashboard'] as const,
  },
  clientes: {
    all: ['clientes'] as const,
    list: (params: ListParams) => ['clientes', params] as const,
    options: ['clientes', 'options'] as const,
    optionSearch: (params: OptionSearchParams) => ['clientes', 'options', params] as const,
    details: ['cliente'] as const,
    detail: (id: number | undefined) => ['cliente', id] as const,
  },
  equipos: {
    all: ['equipos'] as const,
    list: (params: EquiposQueryParams) => ['equipos', params] as const,
    options: ['equipos', 'options'] as const,
    optionSearch: (params: OptionSearchParams) => ['equipos', 'options', params] as const,
    byCliente: (clienteId: number | undefined) => ['equipos', 'cliente', clienteId] as const,
    details: ['equipo'] as const,
    detail: (id: number | undefined) => ['equipo', id] as const,
  },
  reparaciones: {
    all: ['reparaciones'] as const,
    list: (params: ReparacionesQueryParams) => ['reparaciones', params] as const,
    boards: ['reparaciones', 'board'] as const,
    boardState: (estado: EstadoReparacion) => ['reparaciones', 'board', estado] as const,
    board: (estado: EstadoReparacion, params: ReparacionesBoardQueryParams) =>
      ['reparaciones', 'board', estado, params] as const,
    counts: ['reparaciones', 'counts'] as const,
    stateCount: (estado: EstadoReparacion, q: string) =>
      ['reparaciones', 'counts', estado, { q }] as const,
    options: ['reparaciones', 'options'] as const,
    optionSearch: (params: OptionSearchParams) => ['reparaciones', 'options', params] as const,
    // Cuelga de `reparaciones`: todo cambio de estado, presupuesto o borrado lo refresca solo.
    avisos: ['reparaciones', 'avisos'] as const,
    avisosList: (params: { page: number; size: number }) => ['reparaciones', 'avisos', params] as const,
    byEquipo: (equipoId: number | undefined) => ['reparaciones', 'equipo', equipoId] as const,
    details: ['reparacion'] as const,
    detail: (id: number | undefined) => ['reparacion', id] as const,
  },
  repairEmail: {
    all: ['repair-email'] as const,
    byReparacion: (id: number) => ['repair-email', id] as const,
    detail: (id: number, generation: number | null) => ['repair-email', id, generation] as const,
  },
  repuestos: {
    all: ['repuestos'] as const,
    list: (params: ListParams) => ['repuestos', params] as const,
    details: ['repuesto'] as const,
    detail: (id: number | undefined) => ['repuesto', id] as const,
    byReparacion: (reparacionId: number | undefined) =>
      ['repuestos', 'reparacion', reparacionId] as const,
  },
  presupuestos: {
    all: ['presupuestos'] as const,
    byReparacion: (reparacionId: number | undefined) => ['presupuestos', reparacionId] as const,
  },
  cobros: {
    all: ['cobros'] as const,
    byReparacion: (reparacionId: number | undefined) => ['cobros', reparacionId] as const,
  },
  datosCobro: {
    all: ['datos-cobro'] as const,
    detail: ['datos-cobro', 'configuracion'] as const,
    qrAll: ['datos-cobro', 'qr'] as const,
    qr: (version: string | null | undefined) => ['datos-cobro', 'qr', version ?? null] as const,
  },
  caja: {
    all: ['caja'] as const,
    range: (rango: CajaQueryRange) =>
      ['caja', rango.desde ?? null, rango.hasta ?? null] as const,
  },
  // `recibo` conserva la tupla histórica; ambos nombres apuntan al mismo objeto
  // para que la migración semántica no cree una segunda caché.
  recibos: resumenQueryKeys,
  resumenes: resumenQueryKeys,
  seguimiento: {
    all: ['seguimiento'] as const,
    byCodigo: (codigo: string | undefined) => ['seguimiento', codigo] as const,
  },
  inventario: {
    all: ['inventario'] as const,
    list: (params: ListParams & { archivados?: boolean; sinCategoria?: boolean }) => ['inventario', params] as const,
    detail: (id: number | undefined) => ['inventario', 'detail', id] as const,
    stockBajo: ['inventario', 'stock-bajo'] as const,
    categorias: ['inventario', 'categorias'] as const,
    preciosAtrasados: ['inventario', 'precios-atrasados'] as const,
    movimientos: (id: number | undefined, params: { page: number; size: number }) => ['inventario', 'movimientos', id, params] as const,
    options: ['inventario', 'options'] as const,
    optionSearch: (params: OptionSearchParams) => ['inventario', 'options', params] as const,
  },
  ventas: {
    all: ['ventas'] as const,
    list: (params: VentasQueryParams) => ['ventas', params] as const,
  },
  salidas: {
    all: ['salidas'] as const,
    list: (params: SalidasQueryParams) => ['salidas', params] as const,
    resumen: (periodo: { desde: string; hasta: string }) => ['salidas', 'resumen', periodo] as const,
  },
  arqueos: {
    all: ['arqueos'] as const,
    actual: ['arqueos', 'actual'] as const,
    list: (params: { page: number; size: number }) => ['arqueos', params] as const,
  },
  precios: {
    all: ['precios'] as const,
    config: ['precios', 'config'] as const,
  },
  usuarios: {
    all: ['usuarios'] as const,
  },
  ganancias: {
    all: ['ganancias'] as const,
    mes: (mes: string, estimada = false) => (estimada ? ['ganancias', mes, 'estimada'] as const : ['ganancias', mes] as const),
    rango: (desde: string, hasta: string) => ['ganancias', 'rango', desde, hasta] as const,
  },
  reportes: {
    all: ['reportes'] as const,
    productos: (params: ReporteQueryParams) => ['reportes', 'productos', params] as const,
    reposicion: (params: ReposicionQueryParams) => ['reportes', 'reposicion', params] as const,
    articulos: (params: { q: string; size: number }) => ['reportes', 'articulos', params] as const,
  },
  legal: {
    all: ['legal'] as const,
    documents: ['legal', 'documents'] as const,
    document: (id: number) => ['legal', 'document', id] as const,
    pending: ['legal', 'pending'] as const,
    acceptances: ['legal', 'acceptances'] as const,
  },
} as const;
