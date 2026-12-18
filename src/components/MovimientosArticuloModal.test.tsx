import { describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server, API } from '../test/server';
import { renderWithProviders } from '../test/renderWithProviders';
import type { Articulo, MovimientoStock } from '../types';
import { MovimientosArticuloModal } from './MovimientosArticuloModal';

const articulo: Articulo = {
  id: 12,
  nombre: 'Pantalla A52',
  descripcion: null,
  sku: null,
  precio: 15000,
  costo: null,
  stock: 5,
  stockMinimo: 1,
  activo: true,
  stockBajo: false,
};

const movimiento = (parche: Partial<MovimientoStock>): MovimientoStock => ({
  id: 1,
  tipo: 'AJUSTE',
  delta: 1,
  stockResultante: 1,
  motivo: null,
  reparacionId: null,
  numeroOrden: null,
  usuario: 'ana@taller.test',
  fecha: '2026-12-14T10:30:00',
  ...parche,
});

const pagina = (content: MovimientoStock[], number = 0, totalPages = 1) => ({
  content,
  page: { size: 10, number, totalElements: content.length, totalPages },
});

const render = () => renderWithProviders(<MovimientosArticuloModal articulo={articulo} onClose={() => {}} />);

describe('MovimientosArticuloModal', () => {
  it('lista cada movimiento con su nombre, delta con signo, stock resultante, motivo y usuario', async () => {
    server.use(http.get(`${API}/inventario/12/movimientos`, () => HttpResponse.json(pagina([
      movimiento({ id: 1, tipo: 'AJUSTE', delta: 3, stockResultante: 8, motivo: 'compra mayorista' }),
      movimiento({ id: 2, tipo: 'REPUESTO_AGREGADO', delta: -2, stockResultante: 5, reparacionId: 40, numeroOrden: '0040' }),
      movimiento({ id: 3, tipo: 'STOCK_INICIAL', delta: 7, stockResultante: 7 }),
      movimiento({ id: 4, tipo: 'REPUESTO_MODIFICADO', delta: -1, stockResultante: 6 }),
      movimiento({ id: 5, tipo: 'REPUESTO_QUITADO', delta: 2, stockResultante: 8 }),
      movimiento({ id: 6, tipo: 'DEVUELTO_AL_CANCELAR', delta: 2, stockResultante: 10 }),
    ]))));
    render();

    const dialogo = await screen.findByRole('dialog', { name: 'Movimientos · Pantalla A52' });
    const items = await within(dialogo).findAllByRole('listitem');
    expect(items).toHaveLength(6);

    expect(items[0]).toHaveTextContent('Ajuste');
    expect(items[0]).toHaveTextContent('compra mayorista');
    expect(items[0]).toHaveTextContent('ana@taller.test');
    expect(within(items[0]).getByLabelText('Suma 3')).toHaveTextContent('+3');
    expect(within(items[0]).getByLabelText('Suma 3')).toHaveClass('text-success');
    expect(items[0]).toHaveTextContent('Stock: 8');
    expect(items[0]).toHaveTextContent(/14 de dic.* de 2026, 10:30/);

    expect(within(items[1]).getByLabelText('Resta 2')).toHaveTextContent('−2');
    expect(within(items[1]).getByLabelText('Resta 2')).toHaveClass('text-danger-fg');
    expect(items[1]).toHaveTextContent('Usado en reparación');

    expect(items[2]).toHaveTextContent('Stock inicial');
    expect(items[3]).toHaveTextContent('Cambio en reparación');
    expect(items[4]).toHaveTextContent('Quitado de reparación');
    expect(items[5]).toHaveTextContent('Devuelto al cancelar');
  });

  it('enlaza la orden con su detalle', async () => {
    server.use(http.get(`${API}/inventario/12/movimientos`, () => HttpResponse.json(pagina([
      movimiento({ tipo: 'REPUESTO_AGREGADO', delta: -2, reparacionId: 40, numeroOrden: '0040' }),
    ]))));
    render();

    const link = await screen.findByRole('link', { name: /Reparación 0040/ });
    expect(link).toHaveAttribute('href', '/reparaciones/40');
  });

  it('sin número de orden usa el id de la reparación', async () => {
    server.use(http.get(`${API}/inventario/12/movimientos`, () => HttpResponse.json(pagina([
      movimiento({ tipo: 'DEVUELTO_AL_CANCELAR', delta: 2, reparacionId: 41, numeroOrden: null }),
    ]))));
    render();

    expect(await screen.findByRole('link', { name: /Reparación #41/ })).toHaveAttribute('href', '/reparaciones/41');
  });

  it('un ajuste sin orden no muestra enlace', async () => {
    server.use(http.get(`${API}/inventario/12/movimientos`, () => HttpResponse.json(pagina([movimiento({})]))));
    render();

    await screen.findByText('Ajuste');
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('sin movimientos muestra un estado vacío', async () => {
    server.use(http.get(`${API}/inventario/12/movimientos`, () => HttpResponse.json(pagina([]))));
    render();

    expect(await screen.findByText('No hay movimientos')).toBeVisible();
  });

  it('muestra un esqueleto mientras carga', async () => {
    server.use(http.get(`${API}/inventario/12/movimientos`, async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
      return HttpResponse.json(pagina([]));
    }));
    render();

    expect(await screen.findByRole('status', { name: 'Cargando movimientos' })).toBeVisible();
    await screen.findByText('No hay movimientos');
  });

  it('ante un error ofrece reintentar', async () => {
    const user = userEvent.setup();
    let intentos = 0;
    server.use(http.get(`${API}/inventario/12/movimientos`, () => {
      intentos += 1;
      return intentos === 1 ? HttpResponse.json({ message: 'x' }, { status: 500 }) : HttpResponse.json(pagina([movimiento({})]));
    }));
    render();

    expect(await screen.findByText('No pudimos cargar los movimientos.')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Ajuste')).toBeVisible();
  });

  it('pagina de a 10, del más nuevo al más viejo', async () => {
    const user = userEvent.setup();
    const pedidos: Array<{ page: string | null; size: string | null }> = [];
    server.use(http.get(`${API}/inventario/12/movimientos`, ({ request }) => {
      const params = new URL(request.url).searchParams;
      pedidos.push({ page: params.get('page'), size: params.get('size') });
      const number = Number(params.get('page'));
      return HttpResponse.json({
        content: [movimiento({ id: number + 1, motivo: `pagina ${number}` })],
        page: { size: 10, number, totalElements: 12, totalPages: 2 },
      });
    }));
    render();

    expect(await screen.findByText('pagina 0')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));

    expect(await screen.findByText('pagina 1')).toBeVisible();
    await waitFor(() => expect(pedidos).toEqual([{ page: '0', size: '10' }, { page: '1', size: '10' }]));
  });
});
