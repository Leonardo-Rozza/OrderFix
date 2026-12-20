import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { http, HttpResponse } from 'msw';
import { renderWithProviders } from '../test/renderWithProviders';
import { server, API } from '../test/server';

const mocks = vi.hoisted(() => ({ isAdmin: true, datosProps: [] as unknown[] }));

vi.mock('../store/auth.store', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../store/auth.store')>()),
  useAuth: () => ({ isAdmin: mocks.isAdmin }),
}));
vi.mock('../api/queries/perfil.queries', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/queries/perfil.queries')>()),
  usePerfilQuery: () => ({ data: { taller: { empleadosVenCajaDelDia: true } }, isPending: false, isError: false }),
}));
vi.mock('../layouts/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('../api/queries/suscripcion.queries', () => ({
  useFunciones: () => ({ cobros: false, inventario: false, empleadosMultiples: false, soloLectura: true }),
}));
vi.mock('../components/DatosCobroCard', () => ({
  DatosCobroCard: (props: unknown) => { mocks.datosProps.push(props); return null; },
}));

import { NumerosPage } from './NumerosPage';

const caja = {
  desde: '2026-08-13', hasta: '2026-08-13', totalCobrado: 1500, cantidad: 1,
  porMetodo: { EFECTIVO: 1500 },
  cobros: [{
    id: 1, reparacionId: 7, codigoOrden: 'OF-7', clienteNombre: 'Ana', monto: 1500, metodo: 'EFECTIVO',
    fecha: '2026-08-13', referencia: null, observaciones: null, estado: 'REGISTRADO',
  }],
};

describe('NumerosPage Cobros sin PRO (solo lectura)', () => {
  beforeEach(() => { mocks.isAdmin = true; mocks.datosProps.length = 0; });

  it('muestra la caja con el aviso en lugar del bloqueo y deja los datos de cobro en solo lectura', async () => {
    server.use(http.get(`${API}/caja`, () => HttpResponse.json(caja)));
    renderWithProviders(<NumerosPage />, { initialEntries: ['/numeros/cobros'], routePath: '/numeros/:tab' });

    expect(await screen.findByRole('region', { name: 'Cobros registrados' })).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Cobros es una función PRO' })).not.toBeInTheDocument();
    expect(screen.getByText('Cobros es PRO. Podés ver lo cargado; para sumar o editar, activá PRO.', { exact: false })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Ver planes PRO' })).toHaveAttribute('href', '/planes');
    expect(mocks.datosProps.at(-1)).toMatchObject({ soloLectura: true });
  });

  it('un empleado con el interruptor ve la caja del día y se le pide al titular', async () => {
    mocks.isAdmin = false;
    server.use(http.get(`${API}/caja`, () => HttpResponse.json(caja)));
    renderWithProviders(<NumerosPage />, { initialEntries: ['/numeros/cobros'], routePath: '/numeros/:tab' });

    expect(await screen.findByRole('region', { name: 'Cobros registrados' })).toBeVisible();
    expect(screen.getByText('Pedile al titular que active PRO.')).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Ver planes PRO' })).not.toBeInTheDocument();
  });
});
