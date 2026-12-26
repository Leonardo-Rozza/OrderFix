import type { CalidadRepuesto, PresupuestoItem, TipoPresupuesto } from '../types';

export const CALIDAD_LABEL: Record<CalidadRepuesto, string> = {
  ORIGINAL: 'Original',
  ALTERNATIVO: 'Alternativo',
  USADO_REACONDICIONADO: 'Usado reacond.',
};

export const TIPO_PRESUPUESTO_LABEL: Record<TipoPresupuesto, string> = {
  ORIGINAL: 'Original',
  ADICIONAL: 'Adicional',
};

/** Label con fallback para enums que el front todavía no conozca. */
export const calidadLabel = (c: CalidadRepuesto | null | undefined): string | null =>
  c ? (CALIDAD_LABEL[c] ?? c) : null;

/** El taller dio solo el total: no hay líneas para mostrar. */
export const esSinDesglose = (items: readonly PresupuestoItem[]) => items.some((item) => item.tipoItem === 'SIN_DESGLOSE');
