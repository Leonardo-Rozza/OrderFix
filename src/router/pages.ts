/**
 * Cargadores de página: un único mapa nombre -> import dinámico. Las rutas los
 * usan con `lazy` y cualquier precarga futura debe llamar a los mismos para
 * compartir el chunk. No importar páginas de forma estática en otro lugar.
 */
export const pages = {
  login: () => import('../pages/LoginPage'),
  register: () => import('../pages/RegisterPage'),
  olvidePassword: () => import('../pages/OlvidePasswordPage'),
  resetPassword: () => import('../pages/ResetPasswordPage'),
  aceptarInvitacion: () => import('../pages/AceptarInvitacionPage'),
  verificarEmail: () => import('../pages/VerificarEmailPage'),
  dashboard: () => import('../pages/DashboardPage'),
  clientes: () => import('../features/clientes/pages/ClientesPage'),
  equipos: () => import('../features/equipos/pages/EquiposPage'),
  reparaciones: () => import('../features/reparaciones/pages/ReparacionesPage'),
  avisosPendientes: () => import('../features/reparaciones/pages/AvisosPendientesPage'),
  reparacionDetalle: () => import('../features/reparaciones/pages/ReparacionDetallePage'),
  resumenDigital: () => import('../pages/ResumenDigitalPage'),
  repuestos: () => import('../pages/RepuestosPage'),
  planes: () => import('../pages/PlanesPage'),
  suscripcionResultado: () => import('../pages/SuscripcionResultadoPage'),
  usuarios: () => import('../pages/UsuariosPage'),
  inventario: () => import('../pages/InventarioPage'),
  importarArticulos: () => import('../features/importacion/pages/ImportarArticulosPage'),
  ventas: () => import('../features/ventas/pages/VentasPage'),
  salidas: () => import('../features/salidas/pages/SalidasPage'),
  cierreCaja: () => import('../features/arqueos/pages/CierreCajaPage'),
  numeros: () => import('../pages/NumerosPage'),
  seguimiento: () => import('../pages/SeguimientoPage'),
  legal: () => import('../pages/LegalDocumentPage'),
  solicitudes: () => import('../features/solicitudes/ConsumerRequestPages'),
  cuenta: () => import('../pages/AccountPage'),
  cuentaBajaAcceso: () => import('../pages/AccountAccessExitPage'),
  cuentaExportacion: () => import('../pages/AccountExportPage'),
  cuentaCierre: () => import('../pages/AccountClosurePage'),
} as const;

export type PageName = keyof typeof pages;
