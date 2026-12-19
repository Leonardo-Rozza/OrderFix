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
}

export type MotivoSinComparacion = 'MES_EN_CURSO' | 'SIN_MES_ANTERIOR' | 'INFLACION_PENDIENTE';

/** Respuesta de GET /ganancias?mes=YYYY-MM (solo administradores). */
export interface GananciasMes {
  mes: string;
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
}
