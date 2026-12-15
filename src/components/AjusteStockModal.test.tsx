import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import type { ReactElement } from 'react';
import { server, API } from '../test/server';
import { renderWithProviders } from '../test/renderWithProviders';
import type { Articulo } from '../types';
import { AjusteStockModal } from './AjusteStockModal';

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

const renderUI = (ui: ReactElement) => renderWithProviders(ui);

describe('AjusteStockModal', () => {
  it('sólo descarta cambios manuales después de confirmarlos', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    renderUI(<AjusteStockModal articulo={articulo} onClose={onClose} />);

    await user.type(screen.getByLabelText(/motivo/i), 'conteo');
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(await screen.findByRole('dialog', { name: '¿Descartar los cambios?' })).toBeVisible();
    expect(onClose).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: /seguir editando/i }));
    expect(screen.getByLabelText(/motivo/i)).toHaveValue('conteo');

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    await user.click(screen.getByRole('button', { name: /descartar cambios/i }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('trata espacios de motivo como baseline, pero protege un cambio de tipo', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    const { unmount } = renderUI(<AjusteStockModal articulo={articulo} onClose={onClose} />);
    await user.type(screen.getByLabelText(/motivo/i), '   ');
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onClose).toHaveBeenCalledOnce();

    unmount();
    onClose.mockClear();
    renderUI(<AjusteStockModal articulo={articulo} onClose={onClose} />);
    await user.click(screen.getByRole('button', { name: /salida/i }));
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(await screen.findByRole('dialog', { name: '¿Descartar los cambios?' })).toBeVisible();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('exige una cantidad entera positiva y no permite una salida que deje stock negativo', async () => {
    const user = userEvent.setup();
    let requests = 0;
    server.use(
      http.post(`${API}/inventario/${articulo.id}/ajuste`, () => {
        requests += 1;
        return HttpResponse.json(articulo);
      }),
    );

    renderUI(<AjusteStockModal articulo={articulo} onClose={vi.fn()} />);

    const cantidad = screen.getByLabelText(/cantidad/i);
    await user.type(cantidad, '1.5');
    expect(screen.getByRole('alert')).toHaveTextContent(/número entero mayor a 0/i);
    expect(cantidad).toHaveAttribute('aria-invalid', 'true');

    await user.clear(cantidad);
    await user.click(screen.getByRole('button', { name: /salida/i }));
    await user.type(cantidad, '6');
    expect(screen.getByRole('alert')).toHaveTextContent(/no puede superar el stock actual \(5\)/i);

    await user.click(screen.getByRole('button', { name: /aplicar ajuste/i }));
    expect(requests).toBe(0);
  });

  it('envía el formulario con Enter y recorta el motivo', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    let body: Record<string, unknown> | undefined;
    server.use(
      http.post(`${API}/inventario/${articulo.id}/ajuste`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ ...articulo, stock: 8 });
      }),
    );

    renderUI(<AjusteStockModal articulo={articulo} onClose={onClose} />);

    expect(screen.getByRole('button', { name: /aplicar ajuste/i })).toHaveAttribute('form', 'ajuste-stock-form');
    await user.type(screen.getByLabelText(/motivo/i), '  compra mayorista  ');
    await user.type(screen.getByLabelText(/cantidad/i), '3{Enter}');

    await waitFor(() => expect(body).toEqual({ delta: 3, motivo: 'compra mayorista' }));
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  });

  it('congela el estado manual mientras aplica el ajuste', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    let releaseRequest: (() => void) | undefined;
    const pendingResponse = new Promise<void>((resolve) => {
      releaseRequest = resolve;
    });
    server.use(
      http.post(`${API}/inventario/${articulo.id}/ajuste`, async () => {
        await pendingResponse;
        return HttpResponse.json({ ...articulo, stock: 7 });
      }),
    );

    renderUI(<AjusteStockModal articulo={articulo} onClose={onClose} />);

    const cantidad = screen.getByLabelText(/cantidad/i);
    const salida = screen.getByRole('button', { name: /salida/i });
    await user.type(cantidad, '2');
    await user.click(screen.getByRole('button', { name: /aplicar ajuste/i }));

    await waitFor(() => expect(cantidad).toBeDisabled());
    expect(salida).toBeDisabled();
    expect(cantidad).toHaveValue(2);

    releaseRequest?.();
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  });

  it('Entrada y Salida son texto real, no mayúsculas por CSS', () => {
    renderUI(<AjusteStockModal articulo={articulo} onClose={vi.fn()} />);

    const entrada = screen.getByRole('button', { name: 'Entrada' });
    const salida = screen.getByRole('button', { name: 'Salida' });
    expect(entrada).toHaveTextContent('Entrada');
    expect(entrada).not.toHaveClass('capitalize');
    expect(salida).not.toHaveClass('capitalize');
    expect(entrada).toHaveAttribute('aria-pressed', 'true');
  });

  it('el motivo queda en el historial y no pasa de 255 caracteres', async () => {
    const user = userEvent.setup();
    let pedidos = 0;
    server.use(http.post(`${API}/inventario/${articulo.id}/ajuste`, () => { pedidos += 1; return HttpResponse.json(articulo); }));
    renderUI(<AjusteStockModal articulo={articulo} onClose={vi.fn()} />);

    expect(screen.getByLabelText(/motivo/i)).toHaveAccessibleDescription(/queda en el historial del artículo/i);
    await user.type(screen.getByLabelText(/cantidad/i), '2');
    await user.click(screen.getByLabelText(/motivo/i));
    await user.paste('m'.repeat(256));
    await user.click(screen.getByRole('button', { name: /aplicar ajuste/i }));

    expect(await screen.findByText('Máximo 255 caracteres')).toBeVisible();
    expect(screen.getByLabelText(/motivo/i)).toHaveAttribute('aria-invalid', 'true');
    expect(pedidos).toBe(0);
  });

  it('un ajuste de 0 no se envía', async () => {
    const user = userEvent.setup();
    let pedidos = 0;
    server.use(http.post(`${API}/inventario/${articulo.id}/ajuste`, () => { pedidos += 1; return HttpResponse.json(articulo); }));
    renderUI(<AjusteStockModal articulo={articulo} onClose={vi.fn()} />);

    await user.type(screen.getByLabelText(/cantidad/i), '0');
    await user.click(screen.getByRole('button', { name: /aplicar ajuste/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/número entero mayor a 0/i);
    expect(pedidos).toBe(0);
  });

  it('muestra bajo su campo lo que el servidor marcó', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    server.use(
      http.post(`${API}/inventario/${articulo.id}/ajuste`, () => HttpResponse.json(
        { code: 'VALIDACION_FALLIDA', message: 'x', details: { campos: { delta: 'El ajuste no puede ser 0', motivo: 'Motivo inválido' } } },
        { status: 400 },
      )),
    );
    renderUI(<AjusteStockModal articulo={articulo} onClose={onClose} />);

    await user.type(screen.getByLabelText(/cantidad/i), '2');
    await user.click(screen.getByRole('button', { name: /aplicar ajuste/i }));

    expect(await screen.findByText('El ajuste no puede ser 0')).toBeVisible();
    expect(screen.getByText('Motivo inválido')).toBeVisible();
    expect(onClose).not.toHaveBeenCalled();
  });
});
