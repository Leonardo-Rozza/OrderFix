import type { MetodoPago } from '../../types';

export type CategoriaSalida = 'MERCADERIA' | 'ENVIOS' | 'SERVICIOS' | 'SUELDOS' | 'RETIRO' | 'OTRO';

export interface Salida {
  id: number;
  /** Día al que corresponde (`YYYY-MM-DD`); puede ser anterior al día en que se registró. */
  fecha: string;
  monto: number;
  metodo: MetodoPago;
  categoria: CategoriaSalida;
  detalle: string | null;
  registradaPor: string;
  /** ISO local, sin zona. */
  registradaAt: string;
  estado: 'ACTIVA' | 'ANULADA';
  anuladaAt: string | null;
  anuladaPor: string | null;
  motivoAnulacion: string | null;
  /** Si quien consulta la puede anular ahora. */
  puedeAnular: boolean;
}

export interface SalidaCreate {
  /** Identidad del formulario: al reintentar se manda la misma y la salida no se repite. */
  operacionId: string;
  monto: number;
  metodo: MetodoPago;
  categoria: CategoriaSalida;
  detalle?: string;
  /** Solo la manda el titular; sin fecha es hoy. */
  fecha?: string;
}

/** Totales de un período, sin las anuladas. */
export interface SalidasResumen {
  desde: string;
  hasta: string;
  total: number;
  cantidad: number;
  porMetodo: Record<MetodoPago, number>;
  porCategoria: Record<CategoriaSalida, number>;
}

/** Sin fechas, el backend responde las de hoy. */
export interface SalidasParams {
  desde?: string;
  hasta?: string;
  categoria?: CategoriaSalida;
  page: number;
  size: number;
}
