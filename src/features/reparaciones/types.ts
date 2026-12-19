import type { Foto } from '../../types';
import type { TipoEquipo } from '../equipos';


export type EstadoReparacion =
  | 'INGRESADO'
  | 'EN_DIAGNOSTICO'
  | 'PRESUPUESTADO'
  | 'EN_PROCESO'
  | 'ESPERANDO_REPUESTO'
  | 'ESPERANDO_ADICIONAL'
  | 'NO_REPARABLE'
  | 'COMPLETADO'
  | 'LISTO_SIN_REPARAR'
  | 'ENTREGADO'
  | 'ABANDONADO'
  | 'CANCELADO';

/** Dimensión de pago de la reparación, independiente del estado (derivada por el backend). */
export type EstadoPago = 'SIN_COBRAR' | 'PARCIAL' | 'PAGADO';

/** Cuenta vinculada al equipo (iCloud / FRP): riesgo de no poder entregarlo activado. */
export type CuentaVinculada = 'NINGUNA' | 'ICLOUD' | 'GOOGLE' | 'OTRA';

export interface Reparacion {
  id: number;
  equipoId: number;
  descripcionProblema: string;
  estado: EstadoReparacion;
  precioEstimado: number | null;
  precioFinal: number | null;
  fechaIngreso: string | null;
  fechaEstimadaEntrega: string | null;
  fechaEntrega: string | null;
  // Agregados por el backend (orden de trabajo ampliada / seguimiento)
  codigoSeguimiento?: string | null;
  /** Correlativo por taller (ORD-2026-0042), inmutable; null en datos viejos. */
  numeroOrden?: string | null;
  total?: number | null;
  totalRepuestos?: number | null;
  /** Suma de cobros (0 en planes FREE, que no usan cobros). */
  cobrado?: number | null;
  /** max(0, total - cobrado). */
  saldo?: number | null;
  /** max(0, cobrado - total): inconsistencia histórica que requiere revisión. */
  excedente?: number | null;
  requiereRevision?: boolean;
  estadoPago?: EstadoPago;
  accesorios?: string | null;
  condicionesIngreso?: string | null;
  observaciones?: string | null;
  tecnicoId?: number | null;
  tecnicoNombre?: string | null;
  /** BREAKING contrato v2: antes era string[]. */
  fotos?: Foto[];
  // Flags de riesgo del ingreso (contrato §4.5)
  mojado?: boolean;
  trabajoEnPlaca?: boolean;
  noTesteableAlIngreso?: boolean;
  tieneBloqueoPantalla?: boolean;
  tieneCuentaVinculada?: CuentaVinculada;
  clienteConoceCredenciales?: boolean;
  /** Derivado (solo lectura): cuenta activa sin credenciales → bandera roja. */
  riesgoCuentaSinCredenciales?: boolean;
  // Entrega y garantía (contrato §4.5)
  /** Cuándo el cliente retiró conforme; se sella sola al pasar a ENTREGADO. */
  fechaConformidadEntrega?: string | null;
  garantiaDias?: number | null;
  garantiaInicio?: string | null;
  garantiaFin?: string | null;
  garantiaCondiciones?: string | null;
  /** Derivado: la garantía todavía no venció. */
  garantiaVigente?: boolean;
  /** Es un retrabajo en garantía (no consumió cupo del plan). */
  esGarantia?: boolean;
  reparacionOrigenId?: number | null;
  // Denormalizado por el backend (equipo + cliente del equipo)
  equipoTipo?: TipoEquipo;
  equipoMarca?: string;
  equipoModelo?: string;
  clienteId?: number;
  clienteNombre?: string;
  clienteApellido?: string;
  clienteTelefono?: string;
  // Reglas que calcula el backend (la UI las muestra, nunca las deduce)
  /** false en ENTREGADO, CANCELADO y ABANDONADO: la orden ya no se edita. */
  editable?: boolean;
  /** true sólo en INGRESADO sin cobros, presupuestos ni repuestos. */
  eliminable?: boolean;
  /** Estados a los que puede pasar hoy (sin contar el actual). */
  transicionesPermitidas?: EstadoReparacion[];
  /** Solo viene en el detalle y solo para un administrador: ausente/null para un empleado o con un backend anterior. */
  ganancia?: GananciaReparacion | null;
}

/**
 * Secretos del equipo. Viven únicamente en memoria local de la ficha autenticada
 * y nunca deben formar parte de listados, caches globales, logs o analytics.
 */
export interface ReparacionCredenciales {
  patronDesbloqueo: string | null;
  pinDesbloqueo: string | null;
}

/** Repuesto contado en la reparación al que todavía le falta el costo. */
export interface RepuestoSinCosto {
  id: number;
  nombre: string;
  cantidad: number;
  /** Costo actual del artículo del inventario, si el repuesto viene de uno. Solo es una sugerencia. */
  costoSugerido: number | null;
}

/** Lo que abre el diálogo de costo: un faltante, o un costo ya guardado que se corrige. */
export type RepuestoParaCosto = RepuestoSinCosto & { costoActual?: number };

/** Ganancia de la reparación; solo la recibe un administrador. */
export interface GananciaReparacion {
  /** Lo mismo que `total` de la reparación. */
  total: number;
  /** Suma de los costos conocidos. */
  costoRepuestos: number;
  /** null mientras falte el costo de algún repuesto: faltante no es cero. Negativa si se pierde plata. */
  ganancia: number | null;
  repuestosSinCosto: RepuestoSinCosto[];
}

/** Respuesta exclusiva de GET /reparaciones/{id}. */
export interface ReparacionDetalle extends Reparacion, ReparacionCredenciales {}

// Respuesta del link de WhatsApp armado por el backend (GET /api/reparaciones/{id}/whatsapp)
export interface WhatsappLink {
  url: string;
  telefono: string;
  mensaje: string;
  linkSeguimiento: string;
}

export interface ReparacionCreate {
  equipoId: number;
  descripcionProblema: string;
  estado?: EstadoReparacion;
  precioEstimado?: number;
  precioFinal?: number;
  fechaIngreso?: string;
  fechaEstimadaEntrega?: string;
  fechaEntrega?: string;
  // Orden de trabajo ampliada (todo opcional)
  patronDesbloqueo?: string;
  pinDesbloqueo?: string;
  accesorios?: string;
  condicionesIngreso?: string;
  observaciones?: string;
  tecnicoId?: number | null;
  fotos?: Foto[];
  // Flags de riesgo del ingreso (default backend: false / NINGUNA)
  mojado?: boolean;
  trabajoEnPlaca?: boolean;
  noTesteableAlIngreso?: boolean;
  tieneBloqueoPantalla?: boolean;
  tieneCuentaVinculada?: CuentaVinculada;
  clienteConoceCredenciales?: boolean;
  // Entrega y garantía
  fechaConformidadEntrega?: string;
  garantiaDias?: number;
  garantiaCondiciones?: string;
}

export interface ReparacionUpdate extends ReparacionCreate {
  id: number;
}

/** Estados con los que puede nacer una orden (el backend responde 400 con cualquier otro). */
export type EstadoInicialReparacion = Extract<EstadoReparacion, 'INGRESADO' | 'EN_DIAGNOSTICO' | 'EN_PROCESO'>;

// Carga rápida: crea cliente + equipo + reparación, con todos los detalles de la orden,
// en un solo request y una sola transacción (POST /api/reparaciones/ingreso-rapido)
export interface IngresoRapidoRequest {
  equipoTipo?: TipoEquipo;
  clienteNombre: string;
  clienteApellido?: string;
  clienteTelefono: string;
  equipoMarca: string;
  equipoModelo: string;
  descripcionProblema: string;
  precioEstimado?: number;
  // Detalles de la orden (todo opcional)
  estado?: EstadoInicialReparacion;
  precioFinal?: number;
  fechaIngreso?: string;
  fechaEstimadaEntrega?: string;
  patronDesbloqueo?: string;
  pinDesbloqueo?: string;
  accesorios?: string;
  condicionesIngreso?: string;
  observaciones?: string;
  mojado?: boolean;
  trabajoEnPlaca?: boolean;
  noTesteableAlIngreso?: boolean;
  tieneBloqueoPantalla?: boolean;
  tieneCuentaVinculada?: CuentaVinculada;
  clienteConoceCredenciales?: boolean;
  tecnicoId?: number | null;
  garantiaDias?: number;
  garantiaCondiciones?: string;
}

export interface IngresoRapidoResponse {
  clienteId: number;
  equipoId: number;
  clienteNuevo: boolean; // false = se reutilizó un cliente existente por teléfono
  reparacion: Reparacion;
}
