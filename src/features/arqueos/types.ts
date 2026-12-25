/**
 * El efectivo desde el último conteo. Sin empezar, todo es null; a un empleado no le llegan los importes que siguen a
 * `inicial`, porque incluyen retiros y sueldos.
 */
export interface CajaActual {
  iniciado: boolean;
  /** Cuándo fue el último conteo (ISO local, sin zona). */
  desde: string | null;
  contadoPor: string | null;
  /** Lo que quedó en la caja en ese conteo. */
  inicial: number | null;
  cobros: number | null;
  salidas: number | null;
  /** Efectivo que se movió por anular algo de antes de `desde`; negativo si salió. */
  anulaciones: number | null;
  esperado: number | null;
  /** Cargadas después de `desde` con fecha de un día anterior: no se restan. */
  salidasAnteriores: number | null;
}

/** Un conteo: `INICIO` solo dice cuánto hay; `CIERRE` lo compara con lo registrado desde el anterior. */
export interface Arqueo {
  id: number;
  tipo: 'INICIO' | 'CIERRE';
  desde: string | null;
  hasta: string;
  inicial: number | null;
  cobros: number | null;
  salidas: number | null;
  anulaciones: number | null;
  esperado: number | null;
  contado: number;
  /** Contado menos esperado; null en un inicio y para un empleado. */
  diferencia: number | null;
  /** Lo que quedó en la caja para el período siguiente. */
  dejado: number;
  nota: string | null;
  registradoPor: string;
  estado: 'ACTIVO' | 'ANULADO';
  anuladoAt: string | null;
  anuladoPor: string | null;
  motivoAnulacion: string | null;
  /** Si quien consulta lo puede anular ahora: solo el último. */
  puedeAnular: boolean;
}

export interface ArqueoInicio {
  /** Identidad del formulario: al reintentar se manda la misma y no se repite. */
  operacionId: string;
  contado: number;
}

export interface ArqueoCierre extends ArqueoInicio {
  /** Sin esto queda todo lo contado. */
  dejado?: number;
  nota?: string;
  /** Lo que el titular tenía en pantalla; si ya cambió, no se guarda nada. */
  esperado?: number;
}
