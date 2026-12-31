import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { entrarComo } from '../../../test/entrarComo';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { API, server } from '../../../test/server';
import { authStore } from '../../../store/auth.store';
import { cuentaVentaStore } from '../../../store/cuentaVenta.store';
import type { VentaCreate } from '../types';

const { funciones } = vi.hoisted(() => ({ funciones: { ventas: true, inventario: true, soloLectura: false } }));
vi.mock('../../../layouts/DashboardLayout', () => ({ DashboardLayout: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('../../../api/queries/suscripcion.queries', () => ({ useFunciones: () => funciones }));

import { VentasPage } from './VentasPage';

const base = { descripcion: null, costo: null, stockMinimo: 0, stockBajo: false, activo: true };
const funda = { ...base, id: 1, nombre: 'Funda iPhone 13', sku: '7791234567890', precio: 8500, stock: 2 };
const cable = { ...base, id: 2, nombre: 'Cable USB-C', sku: 'CAB-C', precio: 5000, stock: 10 };
const vidrio = { ...base, id: 3, nombre: 'Vidrio templado', sku: 'CAB-V', precio: 4000, stock: 0 };
const articulos = [cable, funda, vidrio];

const venta = (body: VentaCreate) => ({
  id: 40, numero: 12, fecha: '2026-12-24T11:00:00', total: body.items.reduce((s, i) => s + i.cantidad * i.precio, 0),
  metodo: body.metodo, referencia: null, vendedor: 'Ana', estado: 'ACTIVA', anuladaAt: null, anuladaPor: null,
  motivoAnulacion: null, stockDevuelto: false, puedeAnular: true, items: [],
});

/** El formato de pesos separa el signo con un espacio fijo. */
const pesos = (texto: string) => texto.replace('$ ', '$\u00a0');

let ventas: VentaCreate[] = [];
let anulaciones: unknown[] = [];

const abrir = async () => {
  const user = userEvent.setup();
  renderWithProviders(<VentasPage />, { initialEntries: ['/ventas'], routePath: '/ventas' });
  await screen.findByRole('button', { name: /Cable USB-C/ });
  return user;
};
const cuenta = () => within(screen.getByRole('region', { name: 'Cuenta' }));
const tocar = (user: ReturnType<typeof userEvent.setup>, nombre: RegExp) =>
  user.click(within(screen.getByRole('list', { name: 'Artículos para vender' })).getByRole('button', { name: nombre }));

beforeEach(() => {
  Object.assign(funciones, { ventas: true, inventario: true, soloLectura: false });
  ventas = [];
  anulaciones = [];
  entrarComo('ROLE_USER');
  server.use(
    http.get(`${API}/inventario`, ({ request }) => {
      const q = (new URL(request.url).searchParams.get('q') ?? '').toLowerCase();
      const content = articulos.filter((a) => `${a.nombre} ${a.sku}`.toLowerCase().includes(q));
      return HttpResponse.json({ content, page: { number: 0, size: 24, totalElements: content.length, totalPages: 1 } });
    }),
    http.get(`${API}/inventario/:id`, ({ params }) => HttpResponse.json(articulos.find((a) => a.id === Number(params.id)))),
    http.post(`${API}/ventas`, async ({ request }) => {
      const body = await request.json() as VentaCreate;
      ventas.push(body);
      return HttpResponse.json(venta(body), { status: 201 });
    }),
    http.post(`${API}/ventas/:id/anulacion`, async ({ request }) => {
      anulaciones.push(await request.json());
      return HttpResponse.json({ ...venta({ operacionId: '', metodo: 'EFECTIVO', items: [] }), estado: 'ANULADA' });
    }),
  );
});
afterEach(() => {
  authStore.getState().logout();
  sessionStorage.clear();
});

describe('Ventas — vender', () => {
  it('tocar agrega, tocar de nuevo suma otro, y cobra con el medio elegido', async () => {
    const user = await abrir();
    await tocar(user, /Funda iPhone 13/);
    await tocar(user, /Funda iPhone 13/);
    await tocar(user, /Cable USB-C/);
    expect(cuenta().getByText('$ 22.000')).toBeVisible();

    await user.click(cuenta().getByRole('radio', { name: 'Transferencia' }));
    await user.type(cuenta().getByLabelText('Referencia (opcional)'), 'OP-9');
    await user.click(cuenta().getByRole('button', { name: pesos('Cobrar $ 22.000') }));

    expect(await cuenta().findByRole('heading', { name: 'Cobrado' })).toHaveFocus();
    expect(cuenta().getByText(/Venta N\.º 12/)).toBeVisible();
    expect(ventas).toHaveLength(1);
    expect(ventas[0]).toMatchObject({
      metodo: 'TRANSFERENCIA', referencia: 'OP-9',
      items: [{ articuloId: 1, cantidad: 2, precio: 8500 }, { articuloId: 2, cantidad: 1, precio: 5000 }],
    });
  });

  it('no elige el medio de pago por la persona: si falta, lo pide', async () => {
    const user = await abrir();
    await tocar(user, /Cable USB-C/);
    await user.click(cuenta().getByRole('button', { name: /^Cobrar/ }));
    expect(cuenta().getByRole('alert')).toHaveTextContent('Elegí cómo te pagó.');
    expect(ventas).toHaveLength(0);
  });

  it('en efectivo calcula el vuelto y frena si no alcanza o si sobra un cero', async () => {
    const user = await abrir();
    await tocar(user, /Funda iPhone 13/);
    await user.click(cuenta().getByRole('radio', { name: 'Efectivo' }));
    const pagaCon = cuenta().getByLabelText('¿Con cuánto paga? (opcional)');

    await user.type(pagaCon, '5000');
    await user.click(cuenta().getByRole('button', { name: /^Cobrar/ }));
    expect(cuenta().getByRole('alert')).toHaveTextContent('Con eso no alcanza: faltan $ 3.500.');

    await user.clear(pagaCon);
    await user.type(pagaCon, '200000');
    await user.click(cuenta().getByRole('button', { name: /^Cobrar/ }));
    expect(cuenta().getByRole('alert')).toHaveTextContent('Fijate con cuánto paga: el vuelto daría $ 191.500.');
    expect(ventas).toHaveLength(0);

    await user.click(cuenta().getByRole('button', { name: pesos('$ 10.000') }));
    expect(cuenta().getByText('$ 1.500')).toBeVisible();
    await user.click(cuenta().getByRole('button', { name: /^Cobrar/ }));
    expect(await cuenta().findByRole('heading', { name: pesos('Vuelto $ 1.500') })).toBeVisible();
    expect(ventas[0]).not.toHaveProperty('pagaCon');
  });

  it('el lector: el código exacto entra solo, dos veces suma dos, y uno desconocido se borra', async () => {
    const user = await abrir();
    const buscador = screen.getByRole('searchbox', { name: 'Buscar o escanear' });
    await user.type(buscador, '7791234567890{Enter}');
    await waitFor(() => expect(cuenta().getByRole('group', { name: 'Funda iPhone 13' })).toBeVisible());
    expect(buscador).toHaveValue('');
    await user.type(buscador, '7791234567890{Enter}');
    await waitFor(() => expect(cuenta().getByLabelText('Cantidad de Funda iPhone 13')).toHaveValue('2'));

    // "1,5" escrito a mano es 1, nunca 15 unidades cobradas.
    const cantidad = cuenta().getByLabelText('Cantidad de Funda iPhone 13');
    await user.clear(cantidad);
    await user.type(cantidad, '1,5');
    expect(cantidad).toHaveValue('1');

    await user.type(buscador, '7790000000001{Enter}');
    expect(await screen.findByText('Ningún artículo tiene el código 7790000000001.')).toBeVisible();
    expect(buscador).toHaveValue('');
    expect(ventas).toHaveLength(0);
  });

  it('el código exacto gana aunque haya otros parecidos; con varios parecidos no elige', async () => {
    const user = await abrir();
    const buscador = screen.getByRole('searchbox', { name: 'Buscar o escanear' });
    await user.type(buscador, 'cab-{Enter}');
    expect(await screen.findByText('Hay 2 que coinciden. Tocá el que lleva.')).toBeVisible();
    expect(screen.queryByRole('group', { name: /Cable/ })).not.toBeInTheDocument();
    await user.type(buscador, 'c{Enter}');
    await waitFor(() => expect(cuenta().getByRole('group', { name: 'Cable USB-C' })).toBeVisible());
  });

  it('si el foco quedó en un botón, lo que escribe el lector va al buscador', async () => {
    const user = await abrir();
    await tocar(user, /Cable USB-C/);
    await user.keyboard('7');
    expect(screen.getByRole('searchbox', { name: 'Buscar o escanear' })).toHaveFocus();
  });

  it('vende un artículo suelto con su nombre y precio', async () => {
    const user = await abrir();
    await user.click(screen.getByRole('button', { name: 'Artículo suelto' }));
    const dialogo = within(screen.getByRole('dialog', { name: 'Artículo suelto' }));
    await user.click(dialogo.getByRole('button', { name: 'Agregar a la cuenta' }));
    expect(dialogo.getByText('Escribí qué es')).toBeVisible();
    expect(dialogo.getByText('Poné el precio')).toBeVisible();
    await user.type(dialogo.getByLabelText(/Qué es/), 'Auriculares usados');
    await user.type(dialogo.getByLabelText(/Precio/), '12000');
    await user.click(dialogo.getByRole('button', { name: 'Agregar a la cuenta' }));

    await user.click(cuenta().getByRole('radio', { name: 'Efectivo' }));
    await user.click(cuenta().getByRole('button', { name: pesos('Cobrar $ 12.000') }));
    await cuenta().findByRole('heading', { name: 'Cobrado' });
    expect(ventas[0].items).toEqual([{ nombre: 'Auriculares usados', cantidad: 1, precio: 12000 }]);
  });

  it('deja cobrar otro precio y quitar un artículo', async () => {
    const user = await abrir();
    await tocar(user, /Funda iPhone 13/);
    await tocar(user, /Cable USB-C/);
    const precio = cuenta().getByLabelText('Precio de Funda iPhone 13');
    await user.clear(precio);
    await user.click(cuenta().getByRole('radio', { name: 'Efectivo' }));
    await user.click(cuenta().getByRole('button', { name: /^Cobrar/ }));
    expect(cuenta().getByText('Poné el precio.')).toBeVisible();
    expect(ventas).toHaveLength(0);
    await user.type(precio, '7000');
    await user.click(cuenta().getByRole('button', { name: 'Quitar Cable USB-C' }));
    expect(cuenta().getByRole('button', { name: pesos('Cobrar $ 7.000') })).toBeVisible();
  });

  it('sin stock explica qué pasa y deja corregirlo ahí mismo', async () => {
    const user = await abrir();
    await tocar(user, /Vidrio templado/);
    const linea = within(cuenta().getByRole('group', { name: 'Vidrio templado' }));
    expect(linea.getByText(/No queda stock/)).toBeVisible();
    await user.click(cuenta().getByRole('radio', { name: 'Efectivo' }));
    await user.click(cuenta().getByRole('button', { name: /^Cobrar/ }));
    expect(ventas).toHaveLength(0);

    server.use(
      http.post(`${API}/inventario/3/ajuste`, () => HttpResponse.json({ ...vidrio, stock: 5 })),
      http.get(`${API}/inventario/3`, () => HttpResponse.json({ ...vidrio, stock: 5 })),
    );
    await user.click(linea.getByRole('button', { name: 'Corregir stock de Vidrio templado' }));
    const dialogo = within(screen.getByRole('dialog', { name: 'Ajustar stock · Vidrio templado' }));
    await user.type(dialogo.getByLabelText('Cantidad'), '5');
    await user.click(dialogo.getByRole('button', { name: 'Aplicar ajuste' }));
    await waitFor(() => expect(cuenta().queryByText(/No queda stock/)).not.toBeInTheDocument());
  });

  it('si otra persona vendió lo último, marca la línea y ofrece dejar lo que hay', async () => {
    server.use(http.post(`${API}/ventas`, () => HttpResponse.json(
      { code: 'STOCK_INSUFICIENTE', message: 'x', details: { articuloId: 1, stock: 1, cantidad: 2 } }, { status: 400 },
    )));
    const user = await abrir();
    await tocar(user, /Funda iPhone 13/);
    await tocar(user, /Funda iPhone 13/);
    await user.click(cuenta().getByRole('radio', { name: 'Efectivo' }));
    await user.click(cuenta().getByRole('button', { name: /^Cobrar/ }));
    expect(await cuenta().findByText(/Queda 1 en stock/)).toBeVisible();
    await user.click(cuenta().getByRole('button', { name: 'Dejar 1' }));
    expect(cuenta().getByRole('button', { name: pesos('Cobrar $ 8.500') })).toBeVisible();
  });

  it('un cobro en duda se reintenta con la misma operación, también después de recargar', async () => {
    const intentos: VentaCreate[] = [];
    server.use(http.post(`${API}/ventas`, async ({ request }) => {
      intentos.push(await request.json() as VentaCreate);
      return intentos.length === 1 ? HttpResponse.error() : HttpResponse.json(venta(intentos[0]), { status: 201 });
    }));
    const user = await abrir();
    await tocar(user, /Cable USB-C/);
    await user.click(cuenta().getByRole('radio', { name: 'Efectivo' }));
    await user.click(cuenta().getByRole('button', { name: /^Cobrar/ }));
    expect(await cuenta().findByRole('alert')).toHaveTextContent('No pudimos confirmar el cobro. Tocá Cobrar de nuevo: si ya había entrado, no se repite.');
    expect(JSON.parse(sessionStorage.getItem('ordenfix-cuenta-venta')!).state.operacionId).toBe(intentos[0].operacionId);
    await user.click(cuenta().getByRole('button', { name: /^Cobrar/ }));
    await cuenta().findByRole('heading', { name: 'Cobrado' });
    expect(intentos[1]).toEqual(intentos[0]);
    expect(cuentaVentaStore.getState().operacionId).not.toBe(intentos[0].operacionId);
  });

  it('si la cuenta ya se había cobrado con otros datos, lo dice y no cobra otra vez', async () => {
    server.use(http.post(`${API}/ventas`, () => HttpResponse.json(
      { code: 'VENTA_OPERACION_CONFLICTO', message: 'x', details: { ventaId: 40, numero: 12 } }, { status: 409 },
    )));
    const user = await abrir();
    await tocar(user, /Cable USB-C/);
    await user.click(cuenta().getByRole('radio', { name: 'Efectivo' }));
    await user.click(cuenta().getByRole('button', { name: /^Cobrar/ }));
    expect(await cuenta().findByRole('alert')).toHaveTextContent('Esta cuenta ya se había cobrado: es la Venta N.º 12.');
    expect(cuenta().getByRole('link', { name: 'Ver ventas' })).toHaveAttribute('href', '/ventas/hechas');
    await user.click(cuenta().getByRole('button', { name: 'Empezar otra cuenta' }));
    expect(cuenta().getByText(/Tocá lo que lleva/)).toBeVisible();
  });

  it('deshacer anula la venta, devuelve el stock y deja todo en la cuenta para corregir', async () => {
    const user = await abrir();
    await tocar(user, /Cable USB-C/);
    await user.click(cuenta().getByRole('radio', { name: 'Efectivo' }));
    await user.click(cuenta().getByRole('button', { name: /^Cobrar/ }));
    await cuenta().findByRole('heading', { name: 'Cobrado' });
    await user.click(cuenta().getByRole('button', { name: 'Deshacer' }));
    expect(await cuenta().findByRole('group', { name: 'Cable USB-C' })).toBeVisible();
    expect(anulaciones).toEqual([{ motivo: 'Se deshizo al momento', devolverStock: true }]);
    expect(screen.getByText(/Se deshizo la Venta N\.º 12/)).toBeVisible();
    await user.click(cuenta().getByRole('button', { name: /^Cobrar/ }));
    await cuenta().findByRole('heading', { name: 'Cobrado' });
    expect(ventas[1].operacionId).not.toBe(ventas[0].operacionId);
  });

  it('cerrar sesión no deja la cuenta de la persona anterior', async () => {
    const user = await abrir();
    await tocar(user, /Cable USB-C/);
    authStore.getState().logout();
    expect(cuentaVentaStore.getState().lineas).toEqual([]);
  });

  it('en el celular la cuenta se abre desde la barra de abajo', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    try {
      const user = await abrir();
      expect(screen.queryByRole('region', { name: 'Cuenta' })).not.toBeInTheDocument();
      await tocar(user, /Cable USB-C/);
      await user.click(screen.getByRole('button', { name: /Ver la cuenta/ }));
      const dialogo = within(screen.getByRole('dialog', { name: 'Cuenta' }));
      await user.click(dialogo.getByRole('radio', { name: 'Efectivo' }));
      await user.click(dialogo.getByRole('button', { name: pesos('Cobrar $ 5.000') }));
      expect(await dialogo.findByRole('heading', { name: 'Cobrado' })).toBeVisible();
      await user.click(dialogo.getByRole('button', { name: 'Listo' }));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Ver la cuenta/ })).not.toBeInTheDocument();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('sin PRO explica que es una función del plan', () => {
    Object.assign(funciones, { ventas: false });
    renderWithProviders(<VentasPage />, { initialEntries: ['/ventas'], routePath: '/ventas' });
    expect(screen.getByRole('heading', { name: 'Ventas es una función PRO' })).toBeVisible();
  });
});
