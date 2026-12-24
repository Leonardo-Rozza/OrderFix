import type { ReactNode } from 'react';
import { matchPath } from 'react-router';
import { SvgIcon as Svg } from '../components/SvgIcon';
import type { Funciones } from '../types';

export interface NavItem {
  key: string;
  label: string;
  /** Etiqueta más corta para la barra inferior. */
  mobileLabel?: string;
  path: string;
  /** Rutas relacionadas que también mantienen activo el destino. */
  activePaths?: string[];
  icon: ReactNode;
  /** Sección futura: se muestra deshabilitada */
  soon?: boolean;
  /** Aparece en la barra inferior mobile */
  mobile?: boolean;
  /** Solo visible para administradores */
  adminOnly?: boolean;
  /** Requiere que esta función del plan esté habilitada (PRO) */
  feature?: 'inventario' | 'cobros' | 'ventas' | 'salidas';
  /** Los empleados la ven solo si el taller encendió el interruptor de la caja del día. */
  empleadosConInterruptor?: boolean;
  /** Un administrador la ve siempre: la sección tiene partes que no dependen del plan (Números: Ganancias). */
  siempreParaAdmin?: boolean;
}

interface NavAccess {
  isAdmin: boolean;
  funciones: Pick<Funciones, 'inventario' | 'cobros' | 'ventas' | 'salidas'>;
  /** Interruptor del taller: los empleados ven la caja del día. */
  empleadosVenCaja?: boolean;
  /** Sin PRO el taller igual ve Inventario, Cobros, Ventas y Salidas, solo para consultar. */
  soloLectura?: boolean;
}

/** Única regla visual de acceso compartida por la barra superior y la navegación móvil. */
export const isNavItemVisible = (item: NavItem, { isAdmin, funciones, empleadosVenCaja = false, soloLectura = false }: NavAccess) =>
  (item.siempreParaAdmin === true && isAdmin)
  || ((!item.adminOnly || isAdmin)
    && (!item.empleadosConInterruptor || isAdmin || empleadosVenCaja)
    && (!item.feature || funciones[item.feature] || soloLectura));

/** Activa un destino tanto en su ruta principal como en pantallas hijas relacionadas. */
export const isNavItemActive = (item: NavItem, pathname: string) =>
  (item.activePaths ?? [item.path]).some((path) =>
    matchPath({ path: `${path}/*`, end: true }, pathname) !== null
  );

export const navItems: NavItem[] = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    mobileLabel: 'Inicio',
    path: '/dashboard',
    mobile: true,
    icon: <Svg><path d="M3 13h8V3H3zM13 21h8V3h-8zM3 21h8v-6H3z" /></Svg>,
  },
  {
    key: 'reparaciones',
    label: 'Reparaciones',
    path: '/reparaciones',
    mobile: true,
    icon: <Svg><path d="M14.7 6.3a4 4 0 0 0-5.66 5.66L3 18l3 3 6.04-6.04a4 4 0 0 0 5.66-5.66l-2.83 2.83-2.83-2.83 2.83-2.83z" /></Svg>,
  },
  {
    key: 'clientes',
    label: 'Clientes',
    path: '/clientes',
    mobile: true,
    icon: <Svg><path d="M16 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 17.5V19M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM20 19v-1.4a3.5 3.5 0 0 0-2.6-3.4M15 4.2a3.5 3.5 0 0 1 0 6.6" /></Svg>,
  },
  {
    key: 'equipos',
    label: 'Equipos',
    path: '/equipos',
    mobile: true,
    icon: <Svg><rect x="6" y="2" width="12" height="20" rx="2.5" /><path d="M11 18h2" /></Svg>,
  },
  {
    key: 'repuestos',
    label: 'Repuestos',
    path: '/repuestos',
    icon: <Svg><path d="m7.5 4.27 9 5.15M21 8l-9 5-9-5 9-5 9 5zM3 8v8l9 5 9-5V8M12 13v8" /></Svg>,
  },
  {
    key: 'planes',
    label: 'Plan',
    path: '/planes',
    activePaths: ['/planes', '/suscripcion/resultado'],
    icon: <Svg><path d="m12 3 2.4 5 5.6.8-4 3.9.9 5.5L12 21l-4.9-2.8.9-5.5-4-3.9 5.6-.8z" /></Svg>,
  },
  {
    key: 'cuenta',
    label: 'Cuenta',
    path: '/cuenta',
    icon: <Svg><circle cx="12" cy="8" r="4" /><path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2" /></Svg>,
  },
  {
    key: 'usuarios',
    label: 'Empleados',
    path: '/usuarios',
    adminOnly: true,
    icon: <Svg><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></Svg>,
  },
  // Secciones sujetas al plan o al rol
  { key: 'ventas', label: 'Ventas', path: '/ventas', feature: 'ventas', icon: <Svg><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4zM3 6h18M16 10a4 4 0 0 1-8 0" /></Svg> },
  { key: 'salidas', label: 'Salidas', path: '/salidas', feature: 'salidas', icon: <Svg><path d="M7 15 17 5M9 5h8v8M4 20h16" /></Svg> },
  // Cobros y Ganancias viven como pestañas de Números; `/numeros` abre la primera que la persona puede usar.
  { key: 'numeros', label: 'Números', path: '/numeros', feature: 'cobros', empleadosConInterruptor: true, siempreParaAdmin: true, icon: <Svg><path d="M3 3v18h18M8 14v4M13 9v9M18 6v12" /></Svg> },
  { key: 'inventario', label: 'Inventario', path: '/inventario', feature: 'inventario', icon: <Svg><path d="M3 7l9-4 9 4-9 4-9-4zM3 7v10l9 4 9-4V7M12 11v10" /></Svg> },
];

export const mobileNavItems = navItems.filter((n) => n.mobile && !n.soon);
export const mobileMoreItems = navItems.filter((n) => !n.mobile && !n.soon);

/** Destinos que en escritorio viven en el menú de cuenta y no en la barra superior. */
const ACCOUNT_MENU_KEYS = ['planes', 'cuenta', 'usuarios'];
export const accountMenuSections = navItems.filter((n) => ACCOUNT_MENU_KEYS.includes(n.key));
/** Secciones de la barra superior de escritorio: todo lo navegable salvo el menú de cuenta y las futuras. */
export const topBarSections = navItems.filter((n) => !n.soon && !ACCOUNT_MENU_KEYS.includes(n.key));
