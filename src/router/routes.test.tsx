import { render, screen } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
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
  authStore.getState().logout();
  server.use(http.get(`${API}/legales/documentos`, () => HttpResponse.json([])));
});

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

  it('cada página se carga bajo demanda: ninguna ruta de página trae su componente de forma estática', () => {
    const flatten = (list: typeof routes): typeof routes => list.flatMap((r) => [r, ...flatten((r.children ?? []) as typeof routes)]);
    const pageRoutes = flatten(routes).filter((r) => r.path && r.path !== '*' && r.path !== '/' && !r.path.endsWith('/recibo'));
    expect(pageRoutes.length).toBeGreaterThan(15);
    for (const route of pageRoutes) {
      expect(route.lazy, route.path).toBeTypeOf('function');
      expect(route.element, route.path).toBeUndefined();
    }
  });
});
