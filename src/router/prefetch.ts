import type { QueryClient } from '@tanstack/react-query';
import { dashboardQueryOptions } from '../api/queries/dashboard.queries';
import { clientesListQueryOptions } from '../features/clientes';
import { equiposListQueryOptions } from '../features/equipos';
import { reparacionesBoardQueryOptions, reparacionesListQueryOptions } from '../features/reparaciones';
import { repuestosListQueryOptions } from '../api/queries/repuestos.queries';
import { inventarioListQueryOptions } from '../api/queries/inventario.queries';
import { VENDIBLES_SIZE } from '../features/ventas';
import { cajaQueryOptions } from '../api/queries/cobros.queries';
import { gananciasQueryOptions } from '../api/queries/ganancias.queries';
import { mesActual } from '../features/ganancias/mes';
import { hoyIso, rangoDeCobros } from '../features/numeros/periodo';
import { usuariosQueryOptions } from '../api/queries/usuarios.queries';
import { queryKeys } from '../api/queryKeys';
import { FASES } from '../config/estados';
import {
  CLIENTES_DEFAULT_SORT,
  DASHBOARD_CLIENTES_PARAMS,
  EQUIPOS_DEFAULT_SORT,
  INVENTARIO_DEFAULT_SORT,
  LIST_PAGE_SIZE,
  REPARACIONES_DEFAULT_SORT,
} from '../config/lists';
import { isMobileViewport } from '../lib/viewport';
import { authStore } from '../store/auth.store';
import { decodeToken, isTokenExpired, normalizeRole } from '../utils/jwt';
import type { Perfil, Suscripcion } from '../types';
import { pages, type PageName } from './pages';

/** Página que atiende cada destino del menú. */
const sectionPages: Record<string, PageName> = {
  '/dashboard': 'dashboard',
  '/clientes': 'clientes',
  '/equipos': 'equipos',
  '/reparaciones': 'reparaciones',
  '/repuestos': 'repuestos',
  '/inventario': 'inventario',
  '/ventas': 'ventas',
  '/salidas': 'salidas',
  '/numeros': 'numeros',
  '/usuarios': 'usuarios',
  '/planes': 'planes',
  '/cuenta': 'cuenta',
};

/** Una precarga nunca es un error para el usuario: si el chunk no baja, lo hará la navegación. */
const loadChunk = (name: PageName) => {
  void pages[name]().catch(() => undefined);
};

interface DataAccess {
  isAdmin: boolean;
  inventario: boolean;
  ventas: boolean;
  cobros: boolean;
  /** Interruptor del taller: los empleados ven la caja del día. */
  empleadosVenCaja: boolean;
}

/**
 * Sólo se piden datos cuando la caché ya demuestra que la sesión es operativa.
 * Cualquier dato faltante se resuelve a favor de no pedir: un 402/403 de una
 * precarga abriría el modal de plan o validaría la sesión sin que el usuario
 * haya abierto nada.
 */
const dataAccess = (client: QueryClient): DataAccess | null => {
  const { token, isAuthenticated } = authStore.getState();
  if (!isAuthenticated || !token || isTokenExpired(token)) return null;
  const perfil = client.getQueryData<Perfil>(queryKeys.perfil.all);
  const suscripcion = client.getQueryData<Suscripcion>(queryKeys.suscripcion.all);
  if (!perfil || !suscripcion) return null;
  if (perfil.usuario.emailVerificado === false || perfil.accesoTaller === 'RESTRICTED') return null;
  return {
    isAdmin: normalizeRole(decodeToken(token)?.role) === 'ADMIN',
    inventario: suscripcion.funciones?.inventario === true,
    ventas: suscripcion.funciones?.ventas === true,
    cobros: suscripcion.funciones?.cobros === true,
    empleadosVenCaja: perfil.taller.empleadosVenCajaDelDia === true,
  };
};

/**
 * Pide los datos con los mismos parámetros que la primera carga de la página
 * abierta desde el menú. Sin reintentos y con el fallo inline: ni toast ni modal.
 */
const prefetchData = (client: QueryClient, path: string, access: DataAccess) => {
  const retry = false;
  const firstPage = { q: '', page: 0, size: LIST_PAGE_SIZE };
  switch (path) {
    case '/dashboard':
      void client.prefetchQuery({ ...dashboardQueryOptions('inline'), retry });
      void client.prefetchQuery({ ...clientesListQueryOptions(DASHBOARD_CLIENTES_PARAMS), retry });
      break;
    case '/clientes':
      void client.prefetchQuery({ ...clientesListQueryOptions({ ...firstPage, sort: CLIENTES_DEFAULT_SORT }), retry });
      break;
    case '/equipos':
      void client.prefetchQuery({ ...equiposListQueryOptions({ ...firstPage, sort: EQUIPOS_DEFAULT_SORT }, 'inline'), retry });
      break;
    case '/reparaciones':
      // Los contadores del tablero y de la lista salen del dashboard.
      void client.prefetchQuery({ ...dashboardQueryOptions('inline'), retry });
      if (isMobileViewport()) {
        void client.prefetchQuery({
          ...reparacionesListQueryOptions({ ...firstPage, sort: REPARACIONES_DEFAULT_SORT }, 'inline'),
          retry,
        });
      } else {
        // Primera etapa del tablero: sólo su primera página.
        for (const estado of FASES[0].estados) {
          void client.prefetchInfiniteQuery({ ...reparacionesBoardQueryOptions({ estado, q: '' }), retry });
        }
      }
      break;
    case '/repuestos':
      void client.prefetchQuery({ ...repuestosListQueryOptions(firstPage, 'inline'), retry });
      break;
    case '/inventario':
      if (access.inventario) void client.prefetchQuery({ ...inventarioListQueryOptions({ ...firstPage, sort: INVENTARIO_DEFAULT_SORT }, 'inline'), retry });
      break;
    case '/ventas':
      if (access.ventas) void client.prefetchQuery({ ...inventarioListQueryOptions({ q: '', page: 0, size: VENDIBLES_SIZE, sort: INVENTARIO_DEFAULT_SORT }, 'inline'), retry });
      break;
    case '/numeros': {
      // Un empleado sin permiso recibiría un 403: solo se precarga lo que puede ver. Un administrador abre
      // el mes en curso; un empleado, la caja de hoy.
      if (access.cobros && (access.isAdmin || access.empleadosVenCaja)) {
        const rango = access.isAdmin ? rangoDeCobros({ mes: mesActual() }, hoyIso()) : {};
        void client.prefetchQuery({ ...cajaQueryOptions(rango, 'inline'), retry });
      }
      if (access.isAdmin) void client.prefetchQuery({ ...gananciasQueryOptions(mesActual(), 'inline'), retry });
      break;
    }
    case '/usuarios':
      if (access.isAdmin) void client.prefetchQuery({ ...usuariosQueryOptions('inline'), retry });
      break;
    // Salidas, Planes y Cuenta: sólo el chunk. Detalle de reparación, email, suscripción,
    // legales, sesión de cuenta, contadores y datos de cobro nunca se precargan.
  }
};

/** Baja el chunk de la sección y, si la sesión lo permite, los datos de su primera carga. */
export const prefetchSection = (client: QueryClient, path: string) => {
  const page = sectionPages[path];
  if (!page) return;
  loadChunk(page);
  const access = dataAccess(client);
  if (access) prefetchData(client, path, access);
};

/** Chunks de las secciones indicadas y del detalle de reparación (se abre desde casi todas). */
export const preloadSectionChunks = (paths: readonly string[]) => {
  for (const path of paths) {
    const page = sectionPages[path];
    if (page) loadChunk(page);
  }
  loadChunk('reparacionDetalle');
};

type NavigatorWithConnection = Navigator & { connection?: { saveData?: boolean } };

/** Ejecuta `task` cuando el navegador está ocioso (Safari no tiene requestIdleCallback). Devuelve la cancelación. */
export const whenIdle = (task: () => void): (() => void) => {
  if (typeof window.requestIdleCallback === 'function') {
    const handle = window.requestIdleCallback(task, { timeout: 5_000 });
    return () => window.cancelIdleCallback(handle);
  }
  const handle = window.setTimeout(task, 2_000);
  return () => window.clearTimeout(handle);
};

/** Quien pidió ahorrar datos no debe pagar descargas que no pidió. */
export const saveDataEnabled = () => (navigator as NavigatorWithConnection).connection?.saveData === true;
