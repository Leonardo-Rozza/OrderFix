/** Reparación entregada a la que le falta el costo de algún repuesto. */
export interface ReparacionSinCosto {
  id: number;
  codigo: string;
  equipo: string;
  repuestosSinCosto: number;
}

/** Mes anterior tal como lo resume el backend para comparar. */
export interface MesAnterior {
  mes: string;
  reparaciones: number;
  total: number;
  /** null si no hay ninguna reparación con todos sus costos. */
  ganancia: number | null;
  /** Cantidad de reparaciones con costo faltante. */
  sinCosto: number;
}

/** Cambio de una cifra contra el mes anterior ya llevado a precios de este mes. */
export interface VariacionReal {
  anteriorAjustado: number;
  /** Porcentaje con un decimal; null si la cifra anterior ajustada no es positiva. */
  variacionReal: number | null;
}

export interface ComparacionInflacion {
  /** Inflación del mes, en porcentaje. */
  inflacion: number;
  total: VariacionReal;
  /** null si a alguno de los dos meses le falta algún costo. */
  ganancia: VariacionReal | null;
  /** true si `inflacion` es la del mes anterior, usada porque la del mes todavía no se publicó. */
  estimada: boolean;
  /** Mes (YYYY-MM) de la inflación usada; null si no es una estimación. */
  inflacionDe: string | null;
}

/** Estimación posible pero no pedida: qué mes y qué inflación se usarían. */
export interface EstimacionDisponible {
  mes: string;
  /** En porcentaje. */
  inflacion: number;
}

export type MotivoSinComparacion = 'MES_EN_CURSO' | 'SIN_MES_ANTERIOR' | 'INFLACION_PENDIENTE' | 'RANGO';

/** Ventas de mostrador del período, aparte de las reparaciones. */
export interface VentasDelPeriodo {
  cantidad: number;
  total: number;
  /** Cubre solo las ventas con todos sus costos. */
  costo: number;
  /** Cubre solo las ventas con todos sus costos; null si no hay ninguna. */
  ganancia: number | null;
  /** Ventas con algún costo sin cargar. */
  sinCosto: number;
}

/** Respuesta de GET /ganancias, por `mes=YYYY-MM` o por `desde` y `hasta` (solo administradores). */
export interface GananciasMes {
  /** null cuando se pidió un rango de días. */
  mes: string | null;
  /** Primer día cubierto (YYYY-MM-DD); en un mes, el 1. */
  desde: string;
  /** Último día cubierto; en un mes, el último día del mes. */
  hasta: string;
  enCurso: boolean;
  reparaciones: number;
  total: number;
  /** Cubre solo las reparaciones completas. */
  costoRepuestos: number;
  /** Cubre solo las reparaciones completas; null si no hay ninguna. Negativa si se pierde. */
  ganancia: number | null;
  sinCosto: ReparacionSinCosto[];
  anterior: MesAnterior | null;
  comparacion: ComparacionInflacion | null;
  sinComparacion: MotivoSinComparacion | null;
  /** Solo en un mes cerrado sin inflación publicada, cuando no se pidió estimarla; null en el resto. */
  estimacionDisponible: EstimacionDisponible | null;
  /** Ausente en un backend anterior. */
  ventas?: VentasDelPeriodo;
}
