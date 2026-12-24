import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server, API } from '../test/server';
import { renderWithProviders } from '../test/renderWithProviders';
import { entrarComo } from '../test/entrarComo';
import { CONFIG_OFICIAL, SIN_RECARGO, mockPreciosConfig } from '../test/preciosFixtures';
import { authStore } from '../store/auth.store';
import type { Articulo, PreciosConfig } from '../types';
import { AjusteStockModal } from './AjusteStockModal';

const articulo: Articulo = {
  id: 12, nombre: 'Funda', descripcion: null, sku: null, precio: 7000, costo: 5000, costoUsd: null,
  stock: 5, stockMinimo: 1, activo: true, stockBajo: false,
};

let enviado: Record<string, unknown> | undefined;
/** Con `null` la configuración de precios nunca llega. */
const abrir = (config: PreciosConfig | null = { ...CONFIG_OFICIAL, recargo: 40 }, datos: Partial<Articulo> = {}) => {
  if (config) mockPreciosConfig(config);
  else server.use(http.get(`${API}/precios/config`, () => new Promise<never>(() => undefined)));
  server.use(http.post(`${API}/inventario/12/ajuste`, async ({ request }) => {
    enviado = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json(articulo);
  }));
  const onClose = vi.fn();
  const vista = renderWithProviders(<AjusteStockModal articulo={{ ...articulo, ...datos }} onClose={onClose} />);
  return { user: userEvent.setup(), onClose, ...vista };
};
const costo = () => screen.getByLabelText('¿Cuánto te costó cada uno?');
const cambiarPrecio = () => screen.findByRole('checkbox', { name: /subir también el precio de venta/i });

beforeEach(() => {
  enviado = undefined;
  window.localStorage.removeItem('ordenfix-precio-con-costo');
  entrarComo('ROLE_ADMIN');
});
afterEach(() => act(() => authStore.getState().logout()));

describe('AjusteStockModal: lo que costó', () => {
  it('trae el último costo y, si no cambió, no pregunta ni manda nada más', async () => {
    const { user, onClose } = abrir();
    expect(costo()).toHaveValue('5.000');
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Cantidad'), '10{Enter}');
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(enviado).toEqual({ delta: 10 });
  });

  it('con otro costo ofrece el precio nuevo, y la respuesta queda para el próximo artículo', async () => {
    const { user, onClose, unmount } = abrir();
    await user.type(screen.getByLabelText('Cantidad'), '10');
    await user.clear(costo());
    await user.type(costo(), '5500');
    const casilla = await cambiarPrecio();
    expect(casilla).not.toBeChecked();
    expect(casilla.closest('label')).toHaveTextContent(/un 10\s%.*7\.000.*7\.700/);
    expect(screen.getByRole('button', { name: 'Aplicar ajuste' })).toBeVisible();
    await user.click(casilla);
    await user.click(screen.getByRole('button', { name: 'Aplicar y subir el precio' }));
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(enviado).toEqual({ delta: 10, costo: 5500, cambiarPrecio: true });

    unmount();
    const otra = abrir();
    await otra.user.clear(costo());
    await otra.user.type(costo(), '6000');
    expect(await cambiarPrecio()).toBeChecked();
  });

  it('si ya vende por encima del sugerido no ofrece bajar el precio', async () => {
    window.localStorage.setItem('ordenfix-precio-con-costo', 'si');
    const { user } = abrir(undefined, { precio: 6000, costo: 2500 });
    await user.clear(costo());
    await user.type(costo(), '3000');
    expect(await screen.findByText(/ya supera el sugerido/)).toHaveTextContent(/6\.000.*4\.200.*queda como está/);
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Cantidad'), '1');
    await user.click(screen.getByRole('button', { name: 'Aplicar ajuste' }));
    await waitFor(() => expect(enviado).toEqual({ delta: 1, costo: 3000, cambiarPrecio: false }));
  });

  it('lo recordado no cambia un precio si no se pudo mostrar cuánto sube', async () => {
    window.localStorage.setItem('ordenfix-precio-con-costo', 'si');
    const { user } = abrir(null);
    await user.clear(costo());
    await user.type(costo(), '5500');
    await user.type(screen.getByLabelText('Cantidad'), '1');
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Aplicar ajuste' }));
    await waitFor(() => expect(enviado).toEqual({ delta: 1, costo: 5500, cambiarPrecio: false }));
  });

  it('sin marcar el precio manda solo el costo', async () => {
    const { user } = abrir();
    await user.clear(costo());
    await user.type(costo(), '5500');
    await user.type(screen.getByLabelText('Cantidad'), '1{Enter}');
    await waitFor(() => expect(enviado).toEqual({ delta: 1, costo: 5500, cambiarPrecio: false }));
  });

  it('vaciarlo es saltearlo', async () => {
    const { user } = abrir();
    await user.clear(costo());
    await user.type(screen.getByLabelText('Cantidad'), '1{Enter}');
    await waitFor(() => expect(enviado).toEqual({ delta: 1 }));
  });

  it('un artículo en dólares se repone en dólares', async () => {
    const { user } = abrir(undefined, { costoUsd: 4, costo: 6000 });
    expect(costo()).toHaveValue('4');
    await user.clear(costo());
    await user.type(costo(), '5');
    await user.type(screen.getByLabelText('Cantidad'), '1{Enter}');
    await waitFor(() => expect(enviado).toEqual({ delta: 1, costoUsd: 5, cambiarPrecio: false }));
  });

  it('sin recargo definido lo dice en vez de sugerir', async () => {
    const { user } = abrir(SIN_RECARGO);
    await user.clear(costo());
    await user.type(costo(), '5500');
    expect(await screen.findByText(/todavía no definiste cuánto le sumás al costo/i)).toBeVisible();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('al corregir el stock desde una venta no se pregunta', () => {
    renderWithProviders(<AjusteStockModal articulo={{ id: 12, nombre: 'Funda', stock: 0 }} onClose={vi.fn()} />);
    expect(screen.queryByLabelText('¿Cuánto te costó cada uno?')).not.toBeInTheDocument();
  });

  it('no se pregunta cuando el stock sale ni a un empleado', async () => {
    const { user, unmount } = abrir();
    await user.click(screen.getByRole('button', { name: 'Salida' }));
    expect(screen.queryByLabelText('¿Cuánto te costó cada uno?')).not.toBeInTheDocument();
    unmount();
    entrarComo('ROLE_USER');
    abrir();
    expect(screen.queryByLabelText('¿Cuánto te costó cada uno?')).not.toBeInTheDocument();
  });
});
