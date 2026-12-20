import type { ReactNode } from 'react';
import { act, fireEvent, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { expect, it, vi } from 'vitest';
import { renderWithProviders } from '../test/renderWithProviders';
import { API, server } from '../test/server';

vi.mock('../layouts/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock('../api/queries/suscripcion.queries', () => ({
  useFunciones: () => ({ cobros: true, inventario: true, empleadosMultiples: true }),
}));
vi.mock('../store/auth.store', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../store/auth.store')>()),
  useAuth: () => ({ isAdmin: true }),
}));
vi.mock('../components/DatosCobroCard', () => ({ DatosCobroCard: () => null }));

import { NumerosPage } from './NumerosPage';

it('restaura el rango si Atrás llega antes de confirmar el render de Volver al mes', async () => {
  server.use(http.get(`${API}/caja`, () => HttpResponse.json({
    desde: '2026-08-01', hasta: '2026-08-15',
    totalCobrado: 0, cantidad: 0, porMetodo: {}, cobros: [],
  })));
  const initialSearch = '?desde=2026-08-01&hasta=2026-08-15&externo=1';
  const { router } = renderWithProviders(<NumerosPage />, {
    initialEntries: [`/numeros/cobros${initialSearch}`],
    routePath: '/numeros/:tab',
  });
  await screen.findByText('No hay cobros en el período');
  const initialKey = router.state.location.key;

  // El router publica la URL antes de que React confirme su transición.
  // Atrás puede llegar durante esa ventana; no esperamos el render intermedio.
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Volver al mes' }));
    expect(router.state.location.search).toBe('?externo=1&mes=2026-08');
    expect(router.state.location.key).not.toBe(initialKey);
    await router.navigate(-1);
  });

  expect(router.state.location.search).toBe(initialSearch);
  expect(router.state.location.key).toBe(initialKey);
  expect(screen.getByRole('button', { name: 'Período: 1 ago – 15 ago 2026' })).toBeVisible();
});
