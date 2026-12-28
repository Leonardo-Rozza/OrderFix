import type { EstadoReparacion, Reparacion } from '../features/reparaciones';

// Tipos base — alineados al contrato del backend OrdenFix

// ========== AUTH ==========
export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  nombreTaller: string;
  telefonoTaller?: string;
  nombreAdmin: string;
  email: string;
  password: string;
  /** Ids of the published legal documents; only sent when documents are published. */
  documentosAceptados?: number[];
}

export interface AuthResponse {
  token: string;
  type: string; // "Bearer"
  email: string;
  /** Dato inicial; los permisos se resuelven con el perfil remoto de la sesión actual. */
  emailVerificado: boolean;
}

// Datos derivados del JWT (decodificado en el front, solo para mostrar)
export interface TokenClaims {
  sub: string; // email
  role?: string;
  tallerId?: number;
  /** Issued-at, epoch seconds. */
  iat?: number;
  exp?: number;
  /** Session id: stable for the whole session, kept across token renewals. */
  sid?: string;
  /** Login instant, epoch seconds, kept across token renewals. */
  auth_time?: number;
}

/** Identidad visible de la sesión autenticada (GET /api/perfil). */
export interface Perfil {
  /** Ausente sólo en backends anteriores al cierre de taller. Valores desconocidos se rechazan. */
  accesoTaller?: 'OPERATIVE' | 'RESTRICTED';
  /** El taller tiene fotos privadas. Ausente (= apagado) en backends anteriores. */
  fotosHabilitadas?: boolean;
  usuario: {
    id: number;
    username: string;
    email: string;
    role: Rol;
    emailVerificado: boolean;
    /** false: the account signs in with Google only. Absent in older backends (= has a password). */
    tienePassword?: boolean;
  };
  taller: {
    id: number;
    nombre: string;
    telefono: string | null;
    /** Interruptor del taller: los empleados ven la caja de hoy. Ausente en backends anteriores (= apagado). */
    empleadosVenCajaDelDia?: boolean;
  };
}

// ========== USUARIOS / EMPLEADOS ==========
export type Rol = 'ADMIN' | 'USER';

export interface Usuario {
  id: number;
  username: string;
  email: string;
  role: Rol;
  active: boolean;
  /** Older backend responses may omit verification; absence is not pending. */
  emailVerificado?: boolean;
}

/** Invitación: el empleado elige su contraseña desde el link del email. */
export interface UsuarioCreate {
  username: string;
  email: string;
}

export interface UsuarioUpdate {
  active?: boolean;
  username?: string;
  email?: string;
}

export interface ApiErrorBody {
  timestamp?: string;
  status?: number;
  error?: string;
  message?: string;
  detail?: string;
  path?: string;
  /** Código estable para errores de dominio que la UI puede resolver inline. */
  code?: string;
  /** Contexto estructurado del conflicto; nunca debe usarse como mensaje visible crudo. */
  details?: Record<string, unknown>;
}

// ========== SUSCRIPCIÓN / PLAN ==========
export type Plan = 'FREE' | 'PRO';
export type EstadoSuscripcion = 'TRIAL' | 'ACTIVA' | 'VENCIDA' | 'CANCELADA';

// Flags de funciones según el plan (PRO habilita estas; FREE en false)
export interface Funciones {
  inventario: boolean;
  cobros: boolean;
  empleadosMultiples: boolean;
  /** Ventas de mostrador; ausente en un backend anterior. */
  ventas?: boolean;
  /** Gastos, compras y retiros; ausente en un backend anterior. */
  salidas?: boolean;
  /** Cierre de caja; ausente en un backend anterior. */
  arqueos?: boolean;
}

/** Oferta mensual actual. La disponibilidad no sustituye permisos ni validación del checkout. */
export interface OfertaPro {
  precioMensual: number;
  moneda: string;
  contratacionDisponible: boolean;
  /** Con precio de fundador: lo que se paga cuando terminan los meses de la oferta. */
  precioDespues?: number | null;
  /** Meses que este taller pagaría al precio de la oferta. */
  mesesPromocion?: number | null;
}

/** La suscripción que Mercado Pago tiene viva para el taller; el importe es el contratado, no la oferta de hoy. */
export interface RenovacionPro {
  estado: 'ACTIVA' | 'PAUSADA';
  precioMensual: number;
  moneda: string;
  precioDespues: number | null;
  cobrosPromocionRestantes: number | null;
}

/** Los datos de facturación llegan en null al empleado: null es «no informado», no «no». */
export interface Suscripcion {
  /** Server-confirmed paid expiry; absent on older backends. */
  accesoProHasta?: string | null;
  /** True only after confirmed renewal cancellation, independent of paid access. */
  renovacionCancelada?: boolean | null;
  /** The latest monthly charge was rejected and the renewal is still on. */
  cobroRechazado?: boolean | null;
  /** End of the extra days PRO lasts while a renewal charge is pending or rejected; null otherwise. */
  margenHasta?: string | null;
  plan: Plan;
  estado: EstadoSuscripcion;
  fechaInicio: string | null;
  fechaFinTrial: string | null;
  proximoCobro: string | null;
  reparacionesEsteMes: number;
  limiteReparacionesMes: number | null; // null = ilimitado (PRO)
  funciones: Funciones;
  /** Días que quedan de la prueba PRO (0 = termina hoy); null fuera de la prueba. */
  diasRestantesPrueba?: number | null;
  /** Sin acceso PRO: inventario, cobros, ventas y caja se pueden ver pero no modificar. */
  soloLectura?: boolean;
  /** Last day of a PRO courtesy granted by the owner (YYYY-MM-DD); null/absent when none or expired. */
  cortesiaProHasta?: string | null;
  /** Opcional durante el despliegue de un backend anterior; ausencia = contratación no disponible. */
  ofertaPro?: OfertaPro | null;
  /** null = no hay una suscripción viva en Mercado Pago; ausente en un backend anterior. */
  renovacion?: RenovacionPro | null;
}

// Respuesta del checkout de Mercado Pago (POST /api/pagos/suscripcion)
export interface CheckoutResponse {
  preapprovalId: string;
  initPoint: string; // URL a la que se redirige al usuario
}

// Métricas del dashboard (GET /api/dashboard)
export interface DashboardStats {
  reparacionesPorEstado: Record<EstadoReparacion, number>;
  totalReparaciones: number;
  reparacionesEsteMes: number;
  equiposListos: number;
  plan: Plan;
  estadoSuscripcion: EstadoSuscripcion;
  /** `null` en prueba PRO y en PRO: no hay tope que mostrar. */
  limiteReparacionesMes: number | null;
  /** Reparaciones del mes contadas contra el tope del plan. */
  cupoUsadoMes?: number;
  articulosStockBajo?: number;
  ultimasReparaciones?: Reparacion[];
  /** `null` para empleados: nunca ven la plata del taller. */
  dinero?: DashboardDinero | null;
  taller?: DashboardTaller;
  tecnicos?: DashboardTecnico[];
}

export interface DashboardDinero {
  cobradoHoy: number;
  cobradoMes: number;
  /** Saldo de las órdenes terminadas (solo terminadas). */
  pendienteDeCobro: number;
  ordenesConSaldo: number;
  ticketPromedioMes: number | null;
  entregadasMes: number;
}

export interface DashboardTaller {
  activas: number;
  atrasadas: number;
  listosParaRetirar: number;
  listosDemorados: number;
  /** Días desde los que un equipo listo cuenta como demorado (7). */
  diasDemora: number;
  presupuestosEsperando: number;
  /** Clientes a los que todavía hay que avisar. Ausente con un backend anterior (= 0). */
  avisosPendientes?: number;
  /** Promedio de días ingreso → entrega, últimos 90 días. */
  tiempoPromedioDias: number | null;
}

export interface DashboardTecnico {
  /** `null` es "Sin asignar". */
  tecnicoId: number | null;
  nombre: string;
  activas: number;
  terminadasMes: number;
}

/** Momento de una foto: prueba de condición de entrada o del trabajo hecho (QA). */
export type MomentoFoto = 'INGRESO' | 'POST_REPARACION';

export interface Foto {
  url: string;
  momento: MomentoFoto;
}

// ========== PRESUPUESTOS ==========
export type PresupuestoEstado = 'PENDIENTE' | 'APROBADO' | 'RECHAZADO' | 'VENCIDO';
export type TipoPresupuesto = 'ORIGINAL' | 'ADICIONAL';
/** SIN_DESGLOSE: un precio total cerrado, siempre como única línea. */
export type TipoItemPresupuesto = 'MANO_DE_OBRA' | 'REPUESTO' | 'SIN_DESGLOSE';
export type CalidadRepuesto = 'ORIGINAL' | 'ALTERNATIVO' | 'USADO_REACONDICIONADO';

export interface PresupuestoItem {
  descripcion: string;
  cantidad: number;
  precioUnitario: number;
  tipoItem: TipoItemPresupuesto;
  /** Solo para repuestos (null en mano de obra). */
  calidad: CalidadRepuesto | null;
}

export interface Presupuesto {
  id: number;
  reparacionId: number;
  estado: PresupuestoEstado;
  tipo: TipoPresupuesto;
  items: PresupuestoItem[];
  total: number;
  manoDeObraTotal: number;
  repuestosTotal: number;
  validezDias: number;
  validoHasta: string | null;
  /** Derivado: PENDIENTE cuyo validoHasta ya pasó (estado también viene VENCIDO). */
  vencido: boolean;
  observaciones: string | null;
  fechaRespuesta: string | null;
  /** Quién respondió: el cliente desde el link o un usuario del taller. null en respuestas anteriores. */
  respondidoPor?: 'CLIENTE' | 'TALLER' | null;
  createdAt: string;
}

/** Presupuesto tal como lo ve el cliente en el link público: sin ids internos ni auditoría. */
export type PresupuestoPublico = Omit<Presupuesto, 'reparacionId' | 'createdAt' | 'respondidoPor'>;

export interface PresupuestoItemCreate {
  descripcion: string;
  cantidad: number;
  precioUnitario: number;
  /** Default del backend: MANO_DE_OBRA. */
  tipoItem?: TipoItemPresupuesto;
  /** Solo aplica a repuestos. */
  calidad?: CalidadRepuesto;
}

export interface PresupuestoCreate {
  items: PresupuestoItemCreate[];
  observaciones?: string;
  /** Default del backend: ORIGINAL. */
  tipo?: TipoPresupuesto;
  /** Default del backend: 7. */
  validezDias?: number;
}

// Seguimiento público del equipo (GET /api/seguimiento/{codigo}, sin token)
export interface SeguimientoActivo {
  codigo: string;
  finalizada: false;
  estado: EstadoReparacion;
  marca: string;
  modelo: string;
  taller: string;
  /** null cuando el taller no cargó un teléfono. */
  tallerTelefono: string | null;
  fechaIngreso: string | null;
  fechaEstimadaEntrega: string | null;
  presupuesto: PresupuestoPublico | null;
}

/** La reparación se cerró hace más de 30 días: el backend ya no expone el detalle. */
export interface SeguimientoFinalizado {
  codigo: string;
  finalizada: true;
  taller: string;
  tallerTelefono: string | null;
}

export type Seguimiento = SeguimientoActivo | SeguimientoFinalizado;

// ========== REPUESTO ==========
export interface Repuesto {
  id: number;
  nombre: string;
  descripcion: string | null;
  precio: number;
  reparacionId: number | null;
  articuloId?: number | null;
  cantidad?: number | null;
  /** El stock de este repuesto ya volvió al inventario (la orden se canceló); nunca se devuelve dos veces. */
  stockDevuelto?: boolean;
  /** Costo por unidad. El backend lo manda solo a administradores (null si falta cargarlo). */
  costo?: number | null;
  // Denormalizado: equipo de la reparación asociada (ej: "Samsung A52")
  reparacionEquipo?: string | null;
}

export interface RepuestoCreate {
  nombre: string;
  descripcion?: string;
  precio: number;
  reparacionId?: number;
  // Enlaza al inventario y descuenta stock (opcional)
  articuloId?: number;
  cantidad?: number;
  /** Solo administradores. Ausente = tomarlo del artículo (alta) o conservarlo (edición); null = borrarlo (edición). */
  costo?: number | null;
}

export interface RepuestoUpdate extends RepuestoCreate {
  id: number;
}

// ========== COBROS / CAJA / RECIBO ==========
export type MetodoPago = 'EFECTIVO' | 'TRANSFERENCIA' | 'TARJETA' | 'MERCADOPAGO' | 'OTRO';
export type EstadoCobro = 'ACTIVO' | 'ANULADO';

export interface Cobro {
  id: number;
  /** null en el cobro de una venta de mostrador. */
  reparacionId: number | null;
  ventaId?: number | null;
  ventaNumero?: number | null;
  /** Quién lo registró; null en los cobros anteriores a este dato. */
  registradoPorNombre?: string | null;
  monto: number;
  metodo: MetodoPago;
  /** Número de operación o identificación manual visible por separado. */
  referencia: string | null;
  observaciones: string | null;
  fecha: string;
  estado: EstadoCobro;
  anuladoAt: string | null;
  anuladoPorNombre: string | null;
  motivoAnulacion: string | null;
}

export interface CobroCreate {
  operacionId?: string;
  monto: number;
  metodo: MetodoPago;
  referencia?: string;
  observaciones?: string;
}

export interface CobroAnulacionRequest {
  motivo: string;
}

/** Instrucciones públicas del taller; OrdenFix no procesa ni verifica pagos. */
export interface DatosCobro {
  alias: string | null;
  titular: string | null;
  entidad: string | null;
  mostrarEnResumen: boolean;
  qrDisponible: boolean;
  qrVersion: string | null;
  /** Los empleados pueden ver la caja del día (solo hoy). */
  empleadosVenCajaDelDia?: boolean;
}

export interface DatosCobroUpdate {
  alias: string | null;
  titular: string | null;
  entidad: string | null;
  mostrarEnResumen: boolean;
  empleadosVenCajaDelDia?: boolean;
}

export interface CobrosReparacion {
  total: number;
  cobrado: number;
  saldo: number;
  excedente: number;
  requiereRevision: boolean;
  pagado: boolean;
  cobros: Cobro[];
}

export interface CajaResumen {
  desde: string;
  hasta: string;
  totalCobrado: number;
  cantidad: number;
  porMetodo: Record<MetodoPago, number>;
  cobros: Cobro[];
  /** Lo que salió en el período; null para un empleado y ausente en un backend anterior. */
  salidas?: { total: number; cantidad: number } | null;
}

export interface ResumenDigitalItem {
  nombre: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
}

export interface ResumenDigitalPago {
  fecha: string;
  monto: number;
  metodo: MetodoPago;
  referencia: string | null;
}

export interface ResumenDigitalDatosCobro {
  alias: string | null;
  titular: string | null;
  entidad: string | null;
  qrDisponible: boolean;
  qrVersion: string | null;
}

/** Resumen operativo autenticado; no constituye un documento fiscal. */
export interface ResumenDigital {
  numeroOrden: string | null;
  codigoSeguimiento: string | null;
  fecha: string;
  estado: EstadoReparacion;
  taller: {
    nombre: string;
    telefono: string | null;
  };
  cliente: {
    nombre: string;
    apellido: string;
    telefono: string | null;
  };
  equipo: {
    marca: string;
    modelo: string;
    descripcionProblema: string;
  };
  detalle: {
    repuestos: ResumenDigitalItem[];
    manoDeObra: number;
    totalRepuestos: number;
  };
  importes: {
    total: number;
    cobrado: number;
    saldo: number;
    excedente: number;
    requiereRevision: boolean;
    pagado: boolean;
  };
  pagos: ResumenDigitalPago[];
  datosCobro: ResumenDigitalDatosCobro | null;
  documentoFiscal: boolean;
  leyenda: string;

  // Compatibilidad temporal con el contrato plano de ReciboDTO.
  reparacionId: number;
  tallerNombre: string;
  tallerTelefono: string | null;
  clienteNombre: string;
  clienteApellido: string;
  clienteTelefono: string | null;
  equipoMarca: string;
  equipoModelo: string;
  descripcionProblema: string;
  repuestos: ResumenDigitalItem[];
  manoDeObra: number;
  totalRepuestos: number;
  total: number;
  cobrado: number;
  saldo: number;
  excedente: number;
  requiereRevision: boolean;
  pagado: boolean;
}

/** @deprecated Usar ResumenDigital. Conserva compatibilidad de imports. */
export type Recibo = ResumenDigital;
/** @deprecated Usar ResumenDigitalItem. */
export type ReciboItem = ResumenDigitalItem;

// ========== INVENTARIO ==========
export interface Articulo {
  id: number;
  nombre: string;
  descripcion: string | null;
  sku: string | null;
  /** La que le puso el taller; null si no tiene. */
  categoria?: string | null;
  precio: number;
  /** null si falta, y siempre null para un empleado. */
  costo: number | null;
  /** Costo en dólares si el artículo se cargó así (entonces `costo` es su conversión en pesos). Solo administradores. */
  costoUsd?: number | null;
  /** Precio que conviene cobrar según el costo y lo que el taller le suma. Solo administradores; null si no hay costo o recargo. */
  precioSugerido?: number | null;
  /** El precio de venta quedó por debajo del 95 % del sugerido. Siempre false para un empleado. */
  precioAtrasado?: boolean;
  stock: number;
  stockMinimo: number;
  /** Archivado = `false`: no aparece en el selector de repuestos. */
  activo: boolean;
  /** Algún repuesto lo usa: no se puede eliminar, sólo archivar. */
  enUso?: boolean;
  stockBajo: boolean;
}

export interface CategoriaArticulos {
  nombre: string;
  articulos: number;
}

export interface ArticuloCreate {
  nombre: string;
  descripcion?: string;
  sku?: string;
  /** `null` la quita; sin mandarla, una edición conserva la que tenía. */
  categoria?: string | null;
  precio: number;
  /** En pesos. Con `costoUsd` no se manda: el servidor lo rechaza si vienen los dos. */
  costo?: number;
  /** En dólares (hasta 9999,99). `null` en una edición pasa el artículo a pesos con el `costo` enviado. */
  costoUsd?: number | null;
  stock?: number;
  stockMinimo?: number;
}

export interface ArticuloUpdate {
  id: number;
  nombre: string;
  descripcion?: string;
  sku?: string;
  categoria?: string | null;
  precio: number;
  costo?: number;
  costoUsd?: number | null;
  stockMinimo?: number;
}

// ========== PRECIOS (dólar y recargo) ==========
export interface DolarEnUso {
  valor: number;
  origen: 'OFICIAL' | 'PROPIO';
  /** Día publicado (oficial) o día en que se cargó el propio, YYYY-MM-DD. */
  fecha: string;
  /** Oficial publicado hace más de 7 días. Nunca para el propio. */
  desactualizado: boolean;
}

export interface PreciosConfig {
  /** El dólar que se usa hoy; null si no hay ninguno. */
  dolar: DolarEnUso | null;
  dolarOficial: { valor: number; fecha: string } | null;
  dolarPropio: number | null;
  /** Porcentaje que se le suma al costo; null = todavía sin definir (no hay precio sugerido). */
  recargo: number | null;
}

export interface PreciosConfigUpdate {
  dolarPropio: number | null;
  recargo: number | null;
}

export type TipoMovimientoStock =
  | 'STOCK_INICIAL'
  | 'AJUSTE'
  | 'REPUESTO_AGREGADO'
  | 'REPUESTO_MODIFICADO'
  | 'REPUESTO_QUITADO'
  | 'DEVUELTO_AL_CANCELAR'
  | 'VENTA'
  | 'VENTA_ANULADA';

/** Una línea del historial de stock de un artículo (la más nueva primero). */
export interface MovimientoStock {
  id: number;
  tipo: TipoMovimientoStock;
  /** Con signo: positivo suma stock, negativo lo resta. */
  delta: number;
  stockResultante: number;
  motivo: string | null;
  reparacionId: number | null;
  numeroOrden: string | null;
  usuario: string | null;
  /** ISO local, sin zona. */
  fecha: string;
}

export interface AjusteStock {
  delta: number;
  motivo?: string;
  /** Lo que costó cada uno esta vez, en pesos o en dólares (uno solo). Solo con stock que entra y para administradores. */
  costo?: number;
  costoUsd?: number;
  /** El precio de venta pasa al sugerido para ese costo. */
  cambiarPrecio?: boolean;
}
