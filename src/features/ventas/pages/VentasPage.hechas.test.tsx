import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { entrarComo } from '../../../test/entrarComo';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { API, server } from '../../../test/server';
import { authStore } from '../../../store/auth.store';
import type { Venta } from '../types';

const { funciones } = vi.hoisted(() => ({ funciones: { ventas: true, inventario: true, soloLectura: false } }));
vi.mock('../../../layouts/DashboardLayout', () => ({ DashboardLayout: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('../../../api/queries/suscripcion.queries', () => ({ useFunciones: () => funciones }));

import { VentasPage } from './VentasPage';

const activa: Venta = {
  id: 40, numero: 12, fecha: '2026-12-24T11:05:00', total: 22000, metodo: 'EFECTIVO', referencia: null, vendedor: 'Ana',
  estado: 'ACTIVA', anuladaAt: null, anuladaPor: null, motivoAnulacion: null, stockDevuelto: false, puedeAnular: true,
  items: [
    { articuloId: 1, nombre: 'Funda', cantidad: 2, precio: 8500, subtotal: 17000, costo: 4000 },
    { articuloId: null, nombre: 'Cable', cantidad: 1, precio: 5000, subtotal: 5000, costo: null },
  ],
};
const anulada: Venta = {
  ...activa, id: 39, numero: 11, estado: 'ANULADA', anuladaAt: '2026-12-24T10:00:00', anuladaPor: 'Leo', motivoAnulacion: 'Se arrepintió',
  stockDevuelto: true, puedeAnular: false,
};

let pedidos: URLSearchParams[] = [];
let anulaciones: unknown[] = [];
const listar = (ventas: Venta[]) => http.get(`${API}/ventas`, ({ request }) => {
  pedidos.push(new URL(request.url).searchParams);
  return HttpResponse.json({ content: ventas, page: { number: 0, size: 20, totalElements: ventas.length, totalPages: 1 } });
});
const abrir = (url = '/ventas/hechas') => {
  renderWithProviders(<VentasPage />, { initialEntries: [url], routePath: '/ventas/:vista' });
  return userEvent.setup();
};

beforeEach(() => {
  Object.assign(funciones, { ventas: true, soloLectura: false });
  pedidos = [];
  anulaciones = [];
  entrarComo('ROLE_ADMIN');
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-24T15:00:00Z'));
  server.use(listar([activa, anulada]), http.post(`${API}/ventas/40/anulacion`, async ({ request }) => {
    anulaciones.push(await request.json());
    return HttpResponse.json({ ...activa, estado: 'ANULADA' });
  }));
});
afterEach(() => {
  vi.useRealTimers();
  authStore.getState().logout();
});

describe('Ventas hechas', () => {
  it('lista las de hoy con qué se llevaron, quién vendió y cuáles se anularon', async () => {
    abrir();
    const fila = await screen.findByRole('button', { name: /Venta N\.º 12/ });
    expect(fila).toHaveTextContent('2 Funda, Cable');
    expect(fila).toHaveTextContent('Ana');
    expect(fila).toHaveTextContent('$ 22.000');
    expect(screen.getByRole('button', { name: /Venta N\.º 11/ })).toHaveTextContent('Anulada');
    expect(Object.fromEntries(pedidos[0])).toEqual({ desde: '2026-12-24', hasta: '2026-12-24', page: '0', size: '20' });
  });

  it('toma el período del link y vuelve a hoy', async () => {
    const user = abrir('/ventas/hechas?desde=2026-12-01&hasta=2026-12-10');
    await screen.findByRole('button', { name: /Venta N\.º 12/ });
    expect(pedidos[0].get('desde')).toBe('2026-12-01');
    await user.click(screen.getByRole('button', { name: 'Ver solo hoy' }));
    await waitFor(() => expect(pedidos.at(-1)?.get('desde')).toBe('2026-12-24'));
  });

  it('un empleado ve solo las suyas de hoy, sin elegir período', async () => {
    entrarComo('ROLE_USER');
    abrir('/ventas/hechas?desde=2026-12-01&hasta=2026-12-10');
    await screen.findByRole('button', { name: /Venta N\.º 12/ });
    expect(pedidos[0].has('desde')).toBe(false);
    expect(screen.getByRole('note')).toHaveTextContent('Ves tus ventas de hoy. El resto las ve un administrador.');
    expect(screen.queryByRole('button', { name: 'Ver solo hoy' })).not.toBeInTheDocument();
  });

  it('anular pide el motivo y pregunta si los artículos volvieron', async () => {
    const user = abrir();
    await user.click(await screen.findByRole('button', { name: /Venta N\.º 12/ }));
    const detalle = within(screen.getByRole('dialog', { name: 'Venta N.º 12' }));
    expect(detalle.getByText(/2 × \$ 8\.500/)).toBeVisible();
    await user.click(detalle.getByRole('button', { name: 'Anular venta' }));
    const dialogo = within(screen.getByRole('dialog', { name: 'Anular Venta N.º 12' }));
    await user.click(dialogo.getByRole('button', { name: 'Anular venta' }));
    expect(dialogo.getByText('Contá por qué se anula')).toBeVisible();
    await user.type(dialogo.getByLabelText(/Motivo/), 'Vino fallada');
    await user.click(dialogo.getByRole('radio', { name: /No volvieron/ }));
    await user.click(dialogo.getByRole('button', { name: 'Anular venta' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(anulaciones).toEqual([{ motivo: 'Vino fallada', devolverStock: false }]);
  });

  it('una anulada cuenta quién, por qué y qué pasó con el stock', async () => {
    const user = abrir();
    await user.click(await screen.findByRole('button', { name: /Venta N\.º 11/ }));
    const detalle = within(screen.getByRole('dialog', { name: 'Venta N.º 11' }));
    expect(detalle.getByText(/La anuló Leo/)).toBeVisible();
    expect(detalle.getByText(/Se arrepintió/)).toBeVisible();
    expect(detalle.getByText(/volvieron al stock/)).toBeVisible();
    expect(detalle.queryByRole('button', { name: 'Anular venta' })).not.toBeInTheDocument();
  });

  it('si ya no la puede anular, dice por qué', async () => {
    entrarComo('ROLE_USER');
    server.use(listar([{ ...activa, puedeAnular: false }]));
    const user = abrir();
    await user.click(await screen.findByRole('button', { name: /Venta N\.º 12/ }));
    expect(screen.getByText('Pasaron más de 10 minutos. Pedile a un administrador que la anule.')).toBeVisible();
  });

  it('un período que no se puede mostrar se explica', async () => {
    server.use(http.get(`${API}/ventas`, () => HttpResponse.json({ code: 'RANGO_MUY_LARGO', message: 'x' }, { status: 400 })));
    abrir('/ventas/hechas?desde=2025-01-01&hasta=2026-12-10');
    expect(await screen.findByText(/hasta 366 días/)).toBeVisible();
  });

  it('sin PRO se pueden mirar, sin vender ni anular', async () => {
    Object.assign(funciones, { ventas: false, soloLectura: true });
    const user = abrir();
    await user.click(await screen.findByRole('button', { name: /Venta N\.º 12/ }));
    expect(screen.getByText(/Ventas es PRO\. Podés ver lo cargado/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Vender' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Anular venta' })).not.toBeInTheDocument();
    expect(screen.getByText('Solo lectura: activá PRO para editar.')).toBeVisible();
  });
});
