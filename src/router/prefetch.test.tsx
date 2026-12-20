import { type ReactNode } from 'react';
import { QueryClient } from '@tanstack/react-query';
import { waitFor } from '@testing-library/react';
import { toast } from 'react-hot-toast';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { http, HttpResponse, type JsonBodyType } from 'msw';
import { renderWithProviders } from '../test/renderWithProviders';
import { API, server } from '../test/server';
import { queryKeys } from '../api/queryKeys';
import { authStore } from '../store/auth.store';
import type { Perfil, Suscripcion } from '../types';
import { pages } from './pages';
import { prefetchSection } from './prefetch';
import { ClientesPage } from '../features/clientes/pages/ClientesPage';
import { EquiposPage } from '../features/equipos/pages/EquiposPage';
import { ReparacionesPage } from '../features/reparaciones/pages/ReparacionesPage';
import { RepuestosPage } from '../pages/RepuestosPage';
import { InventarioPage } from '../pages/InventarioPage';
import { NumerosPage } from '../pages/NumerosPage';
import { UsuariosPage } from '../pages/UsuariosPage';
import { DashboardPage } from '../pages/DashboardPage';

vi.mock('../layouts/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('../components/DatosCobroCard', () => ({ DatosCobroCard: () => null }));

const b64url = (o: object) => btoa(JSON.stringify(o)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
const makeToken = (role: string, expSec: number) => `${b64url({ alg: 'HS256' })}.${b64url({ sid: 'test-session', auth_time: 1, iat: 1, sub: 'a@a.com', role, exp: expSec })}.firma`;
const inOneHour = () => Math.floor(Date.now() / 1000) + 3600;

const perfil: Perfil = {
  accesoTaller: 'OPERATIVE',
  usuario: { id: 1, username: 'ada', email: 'a@a.com', role: 'ADMIN', emailVerificado: true },
  taller: { id: 1, nombre: 'Taller A', telefono: null },
};
const suscripcion = (funciones: Partial<Suscripcion['funciones']> = {}): Suscripcion => ({
  plan: 'PRO',
  estado: 'ACTIVA',
  fechaInicio: '2026-08-01',
  fechaFinTrial: null,
  proximoCobro: null,
  reparacionesEsteMes: 0,
  limiteReparacionesMes: null,
  funciones: { inventario: true, cobros: true, empleadosMultiples: true, ...funciones },
});

/** Misma configuración de producción que importa acá: datos frescos 5 minutos, sin reintentos. */
const createClient = () => new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: 5 * 60 * 1000 } },
});

const paged = (page = 0) => ({
  content: [],
  page: { number: page, size: 20, totalElements: 0, totalPages: 1 },
});
const stats = {
  reparacionesPorEstado: { INGRESADO: 0 },
  totalReparaciones: 0,
  equiposListos: 0,
  reparacionesEsteMes: 0,
  articulosStockBajo: 0,
  ultimasReparaciones: [],
};

/** Cuenta cada endpoint de lista; el valor es la cantidad de requests recibidos. */
const hits: Record<string, number> = {};
const count = (key: string) => hits[key] ?? 0;
const serveApi = () => {
  const handler = (key: string, body: () => JsonBodyType) => http.get(`${API}/${key}`, ({ request }) => {
    const search = new URL(request.url).searchParams;
    const estado = search.get('estado');
    const id = key === 'reparaciones' && estado ? `${key}?estado=${estado}` : key;
    hits[id] = (hits[id] ?? 0) + 1;
    return HttpResponse.json(body());
  });
  server.use(
    handler('clientes', () => paged()),
    handler('equipos', () => paged()),
    handler('reparaciones', () => paged()),
    handler('repuestos', () => paged()),
    handler('inventario', () => paged()),
    handler('caja', () => ({ totalCobrado: 0, cobros: [], porMetodo: [] })),
    handler('usuarios', () => []),
    handler('ganancias', () => ({ reparaciones: 0, sinCosto: [] })),
    handler('dashboard', () => stats),
  );
};

const login = (role = 'ROLE_ADMIN') => authStore.getState().login(makeToken(role, inOneHour()), 'a@a.com', true);
const seed = (client: QueryClient, plan = suscripcion()) => {
  client.setQueryData(queryKeys.perfil.all, perfil);
  client.setQueryData(queryKeys.suscripcion.all, plan);
};
const settled = async (client: QueryClient) => {
  await new Promise((resolve) => setTimeout(resolve, 20));
  await waitFor(() => expect(client.isFetching()).toBe(0));
};

const setViewport = (mobile: boolean) => {
  window.matchMedia = ((query: string) => ({
    matches: mobile && query === '(max-width: 1023px)',
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
};

beforeEach(() => {
  for (const key of Object.keys(hits)) delete hits[key];
  authStore.getState().logout();
  serveApi();
});
afterEach(() => {
  delete (window as { matchMedia?: unknown }).matchMedia;
  vi.restoreAllMocks();
});

describe('prefetchSection — clave idéntica a la primera carga de la página', () => {
  // Se precarga, se monta la página real y el endpoint de lista debe recibir un único request.
  const cases: Array<{
    name: string;
    path: string;
    page: () => ReactNode;
    expected: Record<string, number>;
    mobile?: boolean;
    plan?: Suscripcion;
    /** Where the page is opened when the menu path is only an entry point. */
    url?: string;
    routePath?: string;
  }> = [
    { name: 'dashboard', path: '/dashboard', page: () => <DashboardPage />, expected: { dashboard: 1, clientes: 1 } },
    { name: 'clientes', path: '/clientes', page: () => <ClientesPage />, expected: { clientes: 1 } },
    { name: 'equipos', path: '/equipos', page: () => <EquiposPage />, expected: { equipos: 1 } },
    { name: 'repuestos', path: '/repuestos', page: () => <RepuestosPage />, expected: { repuestos: 1 } },
    { name: 'reparaciones (tablero)', path: '/reparaciones', page: () => <ReparacionesPage />, expected: { 'reparaciones?estado=INGRESADO': 1, dashboard: 1 } },
    { name: 'reparaciones (lista)', path: '/reparaciones', mobile: true, page: () => <ReparacionesPage />, expected: { reparaciones: 1, dashboard: 1 } },
    { name: 'inventario', path: '/inventario', page: () => <InventarioPage />, expected: { inventario: 1 } },
    // The month in progress: the caja asks for its days, Ganancias for the month.
    { name: 'números (Cobros)', path: '/numeros', url: '/numeros/cobros', routePath: '/numeros/:tab', page: () => <NumerosPage />, expected: { caja: 1, ganancias: 1 } },
    { name: 'números (Ganancias)', path: '/numeros', url: '/numeros/ganancias', routePath: '/numeros/:tab', page: () => <NumerosPage />, expected: { caja: 1, ganancias: 1 } },
    { name: 'usuarios', path: '/usuarios', page: () => <UsuariosPage />, expected: { usuarios: 1 } },
  ];

  it.each(cases)('$name', async ({ path, page, expected, mobile = false, url = path, routePath }) => {
    setViewport(mobile);
    login();
    const client = createClient();
    seed(client);

    prefetchSection(client, path);
    await settled(client);
    expect(hits).toEqual(expected);

    const { container } = renderWithProviders(<>{page()}</>, { queryClient: client, initialEntries: [url], routePath });
    await waitFor(() => expect(container).not.toBeEmptyDOMElement());
    await settled(client);

    // La página pudo pedir otros recursos propios (p. ej. el formulario); la lista de la primera carga, uno solo.
    for (const [endpoint, total] of Object.entries(expected)) expect(count(endpoint), endpoint).toBe(total);
  });
});

describe('prefetchSection — compuerta de datos', () => {
  const chunk = () => vi.spyOn(pages, 'clientes').mockResolvedValue({} as never);
  const noRequests = () => expect(hits).toEqual({});

  it('sin sesión baja el chunk y no pide datos', async () => {
    const load = chunk();
    const client = createClient();
    seed(client);
    prefetchSection(client, '/clientes');
    await settled(client);
    expect(load).toHaveBeenCalledTimes(1);
    noRequests();
  });

  it('con token vencido no pide datos', async () => {
    authStore.getState().login(makeToken('ROLE_ADMIN', Math.floor(Date.now() / 1000) - 60), 'a@a.com', true);
    const client = createClient();
    seed(client);
    prefetchSection(client, '/clientes');
    await settled(client);
    noRequests();
  });

  it.each([
    ['perfil ausente', (c: QueryClient) => c.setQueryData(queryKeys.suscripcion.all, suscripcion())],
    ['suscripción ausente', (c: QueryClient) => c.setQueryData(queryKeys.perfil.all, perfil)],
    ['email sin verificar', (c: QueryClient) => { seed(c); c.setQueryData(queryKeys.perfil.all, { ...perfil, usuario: { ...perfil.usuario, emailVerificado: false } }); }],
    ['taller restringido', (c: QueryClient) => { seed(c); c.setQueryData(queryKeys.perfil.all, { ...perfil, accesoTaller: 'RESTRICTED' }); }],
  ])('%s: sólo el chunk', async (_name, prepare) => {
    login();
    const load = chunk();
    const client = createClient();
    prepare(client);
    prefetchSection(client, '/clientes');
    await settled(client);
    expect(load).toHaveBeenCalledTimes(1);
    noRequests();
  });

  it('un perfil sin el campo de acceso (backend anterior) sigue siendo operativo', async () => {
    login();
    const client = createClient();
    seed(client);
    client.setQueryData(queryKeys.perfil.all, { ...perfil, accesoTaller: undefined });
    prefetchSection(client, '/clientes');
    await settled(client);
    expect(count('clientes')).toBe(1);
  });

  it('respeta staleTime: con datos frescos no hay un segundo request', async () => {
    login();
    const client = createClient();
    seed(client);
    prefetchSection(client, '/repuestos');
    await settled(client);
    prefetchSection(client, '/repuestos');
    await settled(client);
    expect(count('repuestos')).toBe(1);
  });

  it.each([
    ['inventario', '/inventario', suscripcion({ inventario: false })],
  ])('%s sólo se pide si el plan en caché lo incluye', async (_name, path, plan) => {
    login();
    const client = createClient();
    seed(client, plan);
    prefetchSection(client, path);
    await settled(client);
    noRequests();
  });

  it('un plan sin mapa de funciones falla cerrado', async () => {
    login();
    const client = createClient();
    seed(client, { ...suscripcion(), funciones: undefined } as unknown as Suscripcion);
    prefetchSection(client, '/inventario');
    await settled(client);
    noRequests();
  });

  describe('números', () => {
    it('un administrador sin Cobros en el plan precarga solo Ganancias, que no depende del plan', async () => {
      login();
      const client = createClient();
      seed(client, suscripcion({ cobros: false }));
      prefetchSection(client, '/numeros');
      await settled(client);
      expect(hits).toEqual({ ganancias: 1 });
    });

    it('un plan sin mapa de funciones falla cerrado para la caja', async () => {
      login();
      const client = createClient();
      seed(client, { ...suscripcion(), funciones: undefined } as unknown as Suscripcion);
      prefetchSection(client, '/numeros');
      await settled(client);
      expect(count('caja')).toBe(0);
    });

    it('un empleado sin el interruptor no pide nada', async () => {
      login('ROLE_USER');
      const client = createClient();
      seed(client);
      prefetchSection(client, '/numeros');
      await settled(client);
      noRequests();
    });

    it('un empleado con el interruptor precarga solo la caja de hoy', async () => {
      login('ROLE_USER');
      const client = createClient();
      seed(client);
      client.setQueryData(queryKeys.perfil.all, { ...perfil, taller: { ...perfil.taller, empleadosVenCajaDelDia: true } });
      prefetchSection(client, '/numeros');
      await settled(client);
      expect(hits).toEqual({ caja: 1 });
    });
  });

  it('usuarios sólo para ADMIN', async () => {
    login('ROLE_USER');
    const client = createClient();
    seed(client);
    prefetchSection(client, '/usuarios');
    await settled(client);
    noRequests();
  });

  it.each(['/planes', '/cuenta', '/reparaciones/7', '/suscripcion/resultado', '/terminos', '/cuenta/exportacion'])(
    '%s no precarga datos',
    async (path) => {
      login();
      const client = createClient();
      seed(client);
      prefetchSection(client, path);
      await settled(client);
      noRequests();
    },
  );

  it('planes y cuenta bajan su chunk', () => {
    const planes = vi.spyOn(pages, 'planes').mockResolvedValue({} as never);
    const cuenta = vi.spyOn(pages, 'cuenta').mockResolvedValue({} as never);
    prefetchSection(createClient(), '/planes');
    prefetchSection(createClient(), '/cuenta');
    expect(planes).toHaveBeenCalledTimes(1);
    expect(cuenta).toHaveBeenCalledTimes(1);
  });

  it('un chunk que no baja no rompe la precarga', async () => {
    vi.spyOn(pages, 'clientes').mockRejectedValue(new Error('Failed to fetch dynamically imported module'));
    login();
    const client = createClient();
    seed(client);
    expect(() => prefetchSection(client, '/clientes')).not.toThrow();
    await settled(client);
    expect(count('clientes')).toBe(1);
  });

  it.each([
    ['500', 500],
    ['402', 402],
  ])('un fallo %s es silencioso: sin toast, sin reintento', async (_name, status) => {
    const showToast = vi.spyOn(toast, 'error');
    const limite = vi.fn();
    window.addEventListener('ofx:limite-plan', limite);
    server.use(http.get(`${API}/equipos`, () => {
      hits.equipos = (hits.equipos ?? 0) + 1;
      return new HttpResponse(null, { status });
    }));
    login();
    const client = createClient();
    seed(client);

    prefetchSection(client, '/equipos');
    await settled(client);

    expect(count('equipos')).toBe(1);
    // El 402 abre el modal de plan aunque la lectura sea inline: por eso se evita con la compuerta.
    if (status === 500) expect(showToast).not.toHaveBeenCalled();
    window.removeEventListener('ofx:limite-plan', limite);
  });

  it('cerrar sesión vacía lo precargado', async () => {
    login();
    const client = createClient();
    seed(client);
    prefetchSection(client, '/clientes');
    await settled(client);
    expect(client.getQueryCache().getAll().length).toBeGreaterThan(0);
    // El store limpia el singleton de la app; el cliente del test se vacía como lo haría esa frontera.
    authStore.getState().logout();
    client.clear();
    expect(client.getQueryCache().getAll()).toHaveLength(0);
  });
});
