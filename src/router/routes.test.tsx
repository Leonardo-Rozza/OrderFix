import { act, render, screen } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, matchRoutes, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { routes } from './routes';
import { authStore } from '../store/auth.store';
import { createTestQueryClient } from '../test/renderWithProviders';
import { server, API } from '../test/server';

const open = (path: string) => {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<QueryClientProvider client={createTestQueryClient()}><RouterProvider router={router} /></QueryClientProvider>);
  return router;
};

vi.mock('../components/ThemeToggle', () => ({ ThemeToggle: () => null }));

beforeEach(() => {
  // JSDOM no implementa scrollTo y la ruta raíz restaura la posición.
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
  authStore.getState().logout();
  server.use(http.get(`${API}/legales/documentos`, () => HttpResponse.json([])));
});

const b64url = (o: object) => btoa(JSON.stringify(o)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
const tokenVigente = () => `${b64url({ alg: 'HS256' })}.${b64url({ sid: 'test-session', auth_time: 1, iat: 1, sub: 'a@a.com', exp: Math.floor(Date.now() / 1000) + 3600 })}.firma`;

describe('la raíz /', () => {
  it('muestra la landing sin sesión, sin loader y sin redirigir', () => {
    const router = open('/');
    // Synchronous on purpose: the landing is never behind a spinner or a lazy chunk.
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/taller de reparaciones/i);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
    expect(screen.getByRole('link', { name: 'Ya tengo cuenta' })).toHaveAttribute('href', '/login');
  });

  it('con una sesión vigente reemplaza la landing por /dashboard', async () => {
    server.use(
      http.get(`${API}/perfil`, () => new HttpResponse(null, { status: 500 })),
      http.get(`${API}/suscripcion`, () => new HttpResponse(null, { status: 500 })),
    );
    authStore.getState().login(tokenVigente(), 'a@a.com', true);
    const router = open('/');
    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/dashboard'));
    expect(router.state.historyAction).toBe('REPLACE');
  });

  it('con un token vencido sigue mostrando la landing', () => {
    authStore.getState().login(`${b64url({ alg: 'HS256' })}.${b64url({ sid: 's', auth_time: 1, iat: 1, sub: 'a@a.com', exp: 1 })}.firma`, 'a@a.com', true);
    const router = open('/');
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });
});

describe('public pages', () => {
  it.each(['/funciones', '/precios'])('%s is readable without a session, without a lazy chunk', (path) => {
    const router = open(path);
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(path);
  });

  it.each(['/funciones', '/precios'])('%s stays readable with a session, instead of redirecting', (path) => {
    authStore.getState().login(tokenVigente(), 'a@a.com', true);
    const router = open(path);
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(path);
  });
});

describe('consumer buttons', () => {
  it.each([['/baja', 'Baja de servicio'], ['/arrepentimiento', 'Arrepentimiento']])('%s opens with and without a session', async (path, heading) => {
    const router = open(path);
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(path);
    authStore.getState().login(tokenVigente(), 'a@a.com', true);
    await vi.waitFor(() => expect(router.state.location.pathname).toBe(path));
  });
});
/** Moved routes: they keep answering, redirecting to the new one. */
const LEGACY_PATHS = ['/caja', '/ganancias'];
/** Prerendered public pages: imported statically so the HTML never waits for a chunk. */
const STATIC_PUBLIC = ['/', '/funciones', '/precios'];

describe('configuración real de rutas', () => {
  it('una visita sin sesión a /dashboard termina en el login', async () => {
    const router = open('/dashboard');
    expect(await screen.findByRole('heading', { name: 'Iniciá sesión' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
  });

  it('el seguimiento público se resuelve sin sesión', async () => {
    server.use(http.get(`${API}/seguimiento/ABC123`, () => new HttpResponse(null, { status: 404 })));
    const router = open('/seguimiento/ABC123');
    expect(await screen.findByText('Código no encontrado')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/seguimiento/ABC123');
  });

  it('las rutas desconocidas redirigen a /dashboard y, sin sesión, al login', async () => {
    const router = open('/no-existe');
    expect(await screen.findByRole('heading', { name: 'Iniciá sesión' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
  });

  it('una pantalla nueva abre desde arriba, volver recupera la posición y un filtro no mueve la lista', async () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(((_x: number, y: number) => { window.scrollY = y; }) as typeof window.scrollTo);
    server.use(http.get(`${API}/seguimiento/:codigo`, () => new HttpResponse(null, { status: 404 })));
    const router = open('/seguimiento/ABC123');
    await screen.findByText('Código no encontrado');
    window.scrollY = 640;

    await act(() => router.navigate('/login'));
    await screen.findByRole('heading', { name: 'Iniciá sesión' });
    expect(window.scrollY).toBe(0);

    window.scrollY = 300;
    await act(() => router.navigate('?q=ana', { preventScrollReset: true }));
    expect(window.scrollY).toBe(300);

    await act(() => router.navigate(-2));
    await screen.findByText('Código no encontrado');
    expect(scrollTo).toHaveBeenLastCalledWith(0, 640);
  });

  it('cada página se carga bajo demanda: ninguna ruta de página trae su componente de forma estática', () => {
    const flatten = (list: typeof routes): typeof routes => list.flatMap((r) => [r, ...flatten((r.children ?? []) as typeof routes)]);
    const pageRoutes = flatten(routes).filter((r) => r.path && r.path !== '*' && !STATIC_PUBLIC.includes(r.path) && !r.path.endsWith('/recibo') && !LEGACY_PATHS.includes(r.path));
    expect(pageRoutes.length).toBeGreaterThan(15);
    for (const route of pageRoutes) {
      expect(route.lazy, route.path).toBeTypeOf('function');
      expect(route.element, route.path).toBeUndefined();
    }
  });
});

describe('Números', () => {
  it('/numeros y cada pestaña abren la misma pantalla, bajo demanda', () => {
    for (const path of ['/numeros', '/numeros/cobros', '/numeros/ganancias', '/numeros/productos']) {
      const route = matchRoutes(routes, path)?.at(-1)?.route;
      expect(route?.lazy, path).toBeTypeOf('function');
    }
    expect(matchRoutes(routes, '/numeros/ganancias')?.at(-1)?.params).toEqual({ tab: 'ganancias' });
  });

  it('/caja y /ganancias siguen existiendo como redirecciones a su pestaña', () => {
    for (const [path, destino] of [['/caja', '/numeros/cobros'], ['/ganancias', '/numeros/ganancias']]) {
      const route = matchRoutes(routes, path)?.at(-1)?.route;
      expect(route?.lazy, path).toBeUndefined();
      expect((route?.element as { props: { to: string } }).props.to).toBe(destino);
    }
  });
});

describe('clientes por avisar', () => {
  it('/reparaciones/por-avisar tiene su propia ruta y no se confunde con el detalle de una reparación', () => {
    const matches = matchRoutes(routes, '/reparaciones/por-avisar');
    expect(matches?.at(-1)?.route.path).toBe('/reparaciones/por-avisar');
    expect(matchRoutes(routes, '/reparaciones/12')?.at(-1)?.route.path).toBe('/reparaciones/:id');
  });
});
