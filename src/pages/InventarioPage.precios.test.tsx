import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { renderWithProviders } from '../test/renderWithProviders';
import { server, API } from '../test/server';
import { authStore } from '../store/auth.store';
import { entrarComo } from '../test/entrarComo';
import { CONFIG_OFICIAL, SIN_RECARGO, mockPreciosConfig } from '../test/preciosFixtures';

vi.mock('../layouts/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

const { funcionesMock } = vi.hoisted(() => ({ funcionesMock: vi.fn() }));
vi.mock('../api/queries/suscripcion.queries', () => ({
  useFunciones: funcionesMock,
}));

vi.mock('../components/ArticuloFormModal', () => ({
  ArticuloFormModal: () => null,
}));

import { InventarioPage } from './InventarioPage';

const base = {
  descripcion: null, sku: null, precio: 8500, costo: 6000, activo: true, enUso: false, stockBajo: false,
  stock: 4, stockMinimo: 1,
};
const normal = { ...base, id: 1, nombre: 'Pantalla OLED', precioAtrasado: false, precioSugerido: 8400 };
const atrasado = { ...base, id: 2, nombre: 'Batería A52', precio: 10000, costo: 33000, precioAtrasado: true, precioSugerido: 46200 };
const atrasadoSinSugerido = { ...base, id: 3, nombre: 'Flex de carga', precioAtrasado: true, precioSugerido: null };

const paged = (content: unknown[]) => ({
  content,
  page: { size: 20, number: 0, totalElements: content.length, totalPages: 1 },
});

const sinNbsp = (texto: string | null) => (texto ?? '').replace(/\u00a0/g, ' ');

const fila = (nombre: string) => {
  const row = screen.getByText(nombre).closest('[data-articulo]');
  if (!(row instanceof HTMLElement)) throw new Error(`Sin fila para ${nombre}`);
  return within(row);
};

beforeEach(() => {
  funcionesMock.mockReturnValue({ inventario: true });
  entrarComo('ROLE_ADMIN');
  mockPreciosConfig();
  server.use(http.get(`${API}/inventario`, () => HttpResponse.json(paged([normal, atrasado]))));
});
afterEach(() => authStore.getState().logout());

describe('InventarioPage: precios atrasados', () => {
  it('marca con texto los artículos con precio atrasado y muestra el sugerido', async () => {
    renderWithProviders(<InventarioPage />, { initialEntries: ['/inventario'] });
    await screen.findByText('Pantalla OLED');
    expect(sinNbsp(fila('Batería A52').getByText(/Precio atrasado/).textContent)).toBe('Precio atrasado · sugerido $ 46.200');
    expect(fila('Pantalla OLED').queryByText(/precio atrasado/i)).not.toBeInTheDocument();
  });

  it('si no hay sugerido, marca solo el atraso', async () => {
    server.use(http.get(`${API}/inventario`, () => HttpResponse.json(paged([atrasadoSinSugerido]))));
    renderWithProviders(<InventarioPage />, { initialEntries: ['/inventario'] });
    await screen.findByText('Flex de carga');
    expect(fila('Flex de carga').getByText('Precio atrasado')).toBeVisible();
  });

  it('un empleado nunca ve la marca ni la vista', async () => {
    entrarComo('ROLE_USER');
    renderWithProviders(<InventarioPage />, { initialEntries: ['/inventario'] });
    await screen.findByText('Pantalla OLED');
    expect(screen.queryByText(/precio atrasado/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Precios atrasados' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Dólar y precios' })).not.toBeInTheDocument();
  });

  it('la vista Precios atrasados usa su lista, filtra y ordena en el cliente y no pagina', async () => {
    const user = userEvent.setup();
    let pagedRequests = 0;
    server.use(
      http.get(`${API}/inventario`, () => { pagedRequests += 1; return HttpResponse.json(paged([normal])); }),
      http.get(`${API}/inventario/precios-atrasados`, () => HttpResponse.json([
        atrasado,
        { ...atrasado, id: 7, nombre: 'Antena', precio: 5000 },
      ])),
    );
    const { router } = renderWithProviders(<InventarioPage />, { initialEntries: ['/inventario'] });
    await screen.findByText('Pantalla OLED');
    const antes = pagedRequests;

    await user.click(screen.getByRole('button', { name: 'Precios atrasados' }));

    expect(await screen.findByText('Antena')).toBeVisible();
    expect(screen.getByText('Batería A52')).toBeVisible();
    expect(new URLSearchParams(router.state.location.search).get('vista')).toBe('precios-atrasados');
    expect(screen.getByText(/precio de venta está por debajo del 95 % del sugerido/i)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Siguiente' })).not.toBeInTheDocument();
    expect(pagedRequests).toBe(antes);

    await user.selectOptions(screen.getByRole('combobox', { name: 'Ordenar' }), 'precio,desc');
    expect(screen.getAllByText(/^(Antena|Batería A52)$/).map((el) => el.textContent)).toEqual(['Batería A52', 'Antena']);

    await user.type(screen.getByRole('searchbox', { name: /buscar inventario/i }), 'anten');
    await waitFor(() => expect(screen.queryByText('Batería A52')).not.toBeInTheDocument(), { timeout: 1_000 });
  });

  it('un empleado con la URL de la vista vuelve a Activos y no pide nada de precios', async () => {
    entrarComo('ROLE_USER');
    const pedidos: string[] = [];
    server.use(
      http.get(`${API}/inventario/precios-atrasados`, () => { pedidos.push('atrasados'); return HttpResponse.json([atrasado]); }),
    );
    const config = mockPreciosConfig();
    const { router } = renderWithProviders(<InventarioPage />, { initialEntries: ['/inventario?vista=precios-atrasados'] });

    await screen.findByText('Pantalla OLED');
    await waitFor(() => expect(router.state.location.search).toBe(''));
    expect(screen.getByRole('button', { name: 'Activos' })).toHaveAttribute('aria-pressed', 'true');
    expect(pedidos).toEqual([]);
    expect(config.count).toBe(0);
  });

  it('un administrador abre la vista directo desde la URL', async () => {
    server.use(http.get(`${API}/inventario/precios-atrasados`, () => HttpResponse.json([atrasado])));
    renderWithProviders(<InventarioPage />, { initialEntries: ['/inventario?vista=precios-atrasados'] });
    expect(await screen.findByText('Batería A52')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Precios atrasados' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('sin artículos atrasados lo dice, con el recargo definido', async () => {
    server.use(http.get(`${API}/inventario/precios-atrasados`, () => HttpResponse.json([])));
    renderWithProviders(<InventarioPage />, { initialEntries: ['/inventario?vista=precios-atrasados'] });
    expect(await screen.findByText('Ningún precio está atrasado')).toBeVisible();
    expect(screen.getByText(/Tus precios de venta están al día con el costo y el 40 % que le sumás/)).toBeVisible();
  });

  it('sin recargo definido explica por qué no hay lista y ofrece definirlo', async () => {
    const user = userEvent.setup();
    mockPreciosConfig(SIN_RECARGO);
    server.use(
      http.get(`${API}/inventario/precios-atrasados`, () => HttpResponse.json([])),
      http.put(`${API}/precios/config`, () => HttpResponse.json(CONFIG_OFICIAL)),
    );
    renderWithProviders(<InventarioPage />, { initialEntries: ['/inventario?vista=precios-atrasados'] });

    expect(await screen.findByText('Todavía no definiste cuánto le sumás al costo')).toBeVisible();
    expect(screen.queryByText('Ningún precio está atrasado')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Definirlo' }));
    expect(await screen.findByRole('dialog', { name: 'Dólar y precios' })).toBeVisible();
  });

  it('con error permite reintentar', async () => {
    const user = userEvent.setup();
    let intentos = 0;
    server.use(http.get(`${API}/inventario/precios-atrasados`, () => {
      intentos += 1;
      return intentos === 1 ? HttpResponse.json({ message: 'x' }, { status: 500 }) : HttpResponse.json([atrasado]);
    }));
    renderWithProviders(<InventarioPage />, { initialEntries: ['/inventario?vista=precios-atrasados'] });
    expect(await screen.findByText('No pudimos cargar el inventario.')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Batería A52')).toBeVisible();
  });

  it('no pide la configuración de precios mientras no hace falta', async () => {
    const config = mockPreciosConfig();
    renderWithProviders(<InventarioPage />, { initialEntries: ['/inventario'] });
    await screen.findByText('Pantalla OLED');
    expect(config.count).toBe(0);
  });
});

describe('InventarioPage: Dólar y precios', () => {
  it('un administrador abre la configuración desde la página', async () => {
    const user = userEvent.setup();
    renderWithProviders(<InventarioPage />, { initialEntries: ['/inventario'] });
    await screen.findByText('Pantalla OLED');
    await user.click(screen.getByRole('button', { name: 'Dólar y precios' }));
    expect(await screen.findByRole('dialog', { name: 'Dólar y precios' })).toBeVisible();
    expect(await screen.findByRole('radio', { name: /dólar oficial/i })).toBeChecked();
  });

  it('sigue disponible sin plan PRO: no es una escritura de inventario', async () => {
    funcionesMock.mockReturnValue({ inventario: false, soloLectura: true });
    renderWithProviders(<InventarioPage />, { initialEntries: ['/inventario'] });
    await screen.findByText('Pantalla OLED');
    expect(screen.getByRole('button', { name: 'Dólar y precios' })).toBeEnabled();
  });
});
