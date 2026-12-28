import { Navigate, Outlet, ScrollRestoration, type RouteObject } from 'react-router';
import type { ComponentType } from 'react';
import { LandingRoute, ProtectedRoute, PublicRoute, VerifiedEmailRoute } from './guards';
import { LandingPage } from '../features/landing/LandingPage';
import { FuncionesPage } from '../features/funciones/FuncionesPage';
import { PricingPage } from '../features/precios/PricingPage';
import { RouteError } from '../components/RouteError';
import { AppLoading } from '../components/AppLoading';
import { NavigationProgress } from '../components/NavigationProgress';
import { ReciboCompatRedirect } from './ReciboCompatRedirect';
import { LegacyRedirect } from './LegacyRedirect';
import { AccountRoute } from './AccountRoute';
import { pages } from './pages';
import { SessionKeeper } from '../components/SessionKeeper';

/** `lazy` de ruta: la pantalla anterior sigue visible mientras baja el chunk de la siguiente. */
const page = <M, K extends keyof M>(load: () => Promise<M>, name: K): NonNullable<RouteObject['lazy']> =>
  async () => ({ Component: (await load())[name] as ComponentType });

const redirectToDashboard = <Navigate to="/dashboard" replace />;

// Los guards son rutas de layout: se montan una vez y las páginas hijas cambian dentro.
const accountRoutes: RouteObject[] = [
  {
    element: <VerifiedEmailRoute><Outlet /></VerifiedEmailRoute>,
    children: [
      { path: '/cuenta/cierre', lazy: page(pages.cuentaCierre, 'AccountClosurePage') },
      { path: '/cuenta/exportacion', lazy: page(pages.cuentaExportacion, 'AccountExportPage') },
    ],
  },
  { path: '/cuenta/baja-acceso', lazy: page(pages.cuentaBajaAcceso, 'AccountAccessExitPage') },
  { path: '/cuenta', lazy: page(pages.cuenta, 'AccountPage') },
];

const publicRoutes: RouteObject[] = [
  { path: '/login', lazy: page(pages.login, 'LoginPage') },
  { path: '/register', lazy: page(pages.register, 'RegisterPage') },
  { path: '/olvide-password', lazy: page(pages.olvidePassword, 'OlvidePasswordPage') },
];

const protectedRoutes: RouteObject[] = [
  { path: '/dashboard', lazy: page(pages.dashboard, 'DashboardPage') },
  { path: '/clientes', lazy: page(pages.clientes, 'ClientesPage') },
  { path: '/equipos', lazy: page(pages.equipos, 'EquiposPage') },
  { path: '/reparaciones', lazy: page(pages.reparaciones, 'ReparacionesPage') },
  // Antes de `:id`: "por-avisar" no es el id de una reparación.
  { path: '/reparaciones/por-avisar', lazy: page(pages.avisosPendientes, 'AvisosPendientesPage') },
  { path: '/reparaciones/:id', lazy: page(pages.reparacionDetalle, 'ReparacionDetallePage') },
  { path: '/reparaciones/:id/resumen', lazy: page(pages.resumenDigital, 'ResumenDigitalPage') },
  { path: '/reparaciones/:id/recibo', element: <ReciboCompatRedirect /> },
  { path: '/repuestos', lazy: page(pages.repuestos, 'RepuestosPage') },
  { path: '/planes', lazy: page(pages.planes, 'PlanesPage') },
  { path: '/suscripcion/resultado', lazy: page(pages.suscripcionResultado, 'SuscripcionResultadoPage') },
  { path: '/usuarios', lazy: page(pages.usuarios, 'UsuariosPage') },
  { path: '/inventario', lazy: page(pages.inventario, 'InventarioPage') },
  { path: '/inventario/importar', lazy: page(pages.importarArticulos, 'ImportarArticulosPage') },
  { path: '/ventas', lazy: page(pages.ventas, 'VentasPage') },
  { path: '/ventas/:vista', lazy: page(pages.ventas, 'VentasPage') },
  { path: '/salidas', lazy: page(pages.salidas, 'SalidasPage') },
  { path: '/salidas/cierre', lazy: page(pages.cierreCaja, 'CierreCajaPage') },
  // `/numeros` without a tab lands on the first one the person can use (the page decides).
  { path: '/numeros', lazy: page(pages.numeros, 'NumerosPage') },
  { path: '/numeros/:tab', lazy: page(pages.numeros, 'NumerosPage') },
  // Cobros and Ganancias moved into Números: old links and bookmarks keep working, with their query.
  { path: '/caja', element: <LegacyRedirect to="/numeros/cobros" /> },
  { path: '/ganancias', element: <LegacyRedirect to="/numeros/ganancias" /> },
];

const appRoutes: RouteObject[] = [
  { element: <AccountRoute><Outlet /></AccountRoute>, children: accountRoutes },
  { element: <PublicRoute><Outlet /></PublicRoute>, children: publicRoutes },
  // Llega desde el link del email; debe funcionar con o sin sesión abierta.
  { path: '/reset-password', lazy: page(pages.resetPassword, 'ResetPasswordPage') },
  // Ídem: el link de la invitación a un empleado funciona con o sin sesión abierta.
  { path: '/invitacion', lazy: page(pages.aceptarInvitacion, 'AceptarInvitacionPage') },
  // Ídem: el link del email de bienvenida se puede abrir estando logueado o no.
  { path: '/verificar-email', lazy: page(pages.verificarEmail, 'VerificarEmailPage') },
  { element: <ProtectedRoute><Outlet /></ProtectedRoute>, children: protectedRoutes },
  // Seguimiento público: accesible sin sesión (lo abre el cliente del taller)
  { path: '/seguimiento/:codigo', lazy: page(pages.seguimiento, 'SeguimientoPage') },
  // Documentos legales públicos: se leen con o sin sesión.
  {
    path: '/terminos',
    lazy: async () => {
      const { LegalTypePage } = await pages.legal();
      return { element: <LegalTypePage tipo="TERMINOS" /> };
    },
  },
  {
    path: '/privacidad',
    lazy: async () => {
      const { LegalTypePage } = await pages.legal();
      return { element: <LegalTypePage tipo="PRIVACIDAD" /> };
    },
  },
  { path: '/legales/:id', lazy: page(pages.legal, 'LegalVersionPage') },
  // Baja y arrepentimiento: se piden sin sesión, y con sesión tampoco redirigen.
  { path: '/baja', lazy: page(pages.solicitudes, 'BajaPage') },
  { path: '/arrepentimiento', lazy: page(pages.solicitudes, 'ArrepentimientoPage') },
  // Landing pública, importada en estático: es el HTML prerenderizado y no puede esperar un chunk.
  { path: '/', element: <LandingRoute><LandingPage /></LandingRoute> },
  // Ídem para las otras páginas públicas; se leen con o sin sesión.
  { path: '/funciones', element: <FuncionesPage /> },
  { path: '/precios', element: <PricingPage /> },
  { path: '*', element: redirectToDashboard },
];

// Ruta raíz con errorElement: cualquier error de render o de descarga cae en una pantalla amigable.
export const routes: RouteObject[] = [
  {
    // Cada pantalla abre desde arriba y "atrás" recupera la posición; los filtros
    // en la URL navegan con preventScrollReset.
    element: <><NavigationProgress /><SessionKeeper /><Outlet /><ScrollRestoration /></>,
    errorElement: <RouteError />,
    HydrateFallback: AppLoading,
    children: appRoutes,
  },
];
