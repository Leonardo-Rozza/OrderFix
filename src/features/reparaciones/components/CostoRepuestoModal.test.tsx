import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { API, server } from '../../../test/server';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { CostoRepuestoModal } from './CostoRepuestoModal';
import type { RepuestoParaCosto } from '../types';
import { entrarComo } from '../../../test/entrarComo';
import { authStore } from '../../../store/auth.store';
import { SIN_DOLAR, mockPreciosConfig } from '../../../test/preciosFixtures';

const repuesto: RepuestoParaCosto = { id: 5, nombre: 'Módulo OLED', cantidad: 2, costoSugerido: null };

const capturarPatch = (status = 200) => {
  const state: { body?: Record<string, unknown>; llamadas: number } = { llamadas: 0 };
  server.use(http.patch(`${API}/repuestos/5/costo`, async ({ request }) => {
    state.llamadas += 1;
    state.body = (await request.json()) as Record<string, unknown>;
    return status === 200
      ? HttpResponse.json({ id: 5, costo: state.body.costo })
      : HttpResponse.json({ code: 'VALIDACION_FALLIDA', details: { campos: { costo: 'El costo no puede ser negativo' } } }, { status });
  }));
  return state;
};

const abrir = (props: Partial<{ repuesto: RepuestoParaCosto | null; onClose: () => void }> = {}) =>
  renderWithProviders(<CostoRepuestoModal repuesto={'repuesto' in props ? props.repuesto! : repuesto} onClose={props.onClose ?? vi.fn()} />);

afterEach(() => {
  cleanup();
  act(() => { authStore.getState().logout(); });
});

describe('CostoRepuestoModal', () => {
  it('no se muestra sin repuesto', () => {
    abrir({ repuesto: null });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('muestra el repuesto y su cantidad, y pide el costo por unidad', async () => {
    abrir();
    const dialog = await screen.findByRole('dialog', { name: 'Cargar costo' });
    expect(dialog).toHaveTextContent('Módulo OLED');
    expect(dialog).toHaveTextContent('Cantidad: 2');
    expect(screen.getByLabelText('Costo por unidad')).toHaveValue('');
    expect(screen.queryByText(/costo actual del artículo/)).not.toBeInTheDocument();
  });

  it('para corregir un costo ya cargado muestra el valor guardado y lo reemplaza', async () => {
    const state = capturarPatch();
    abrir({ repuesto: { ...repuesto, costoActual: 800 } });
    expect(await screen.findByRole('dialog', { name: 'Cambiar costo' })).toBeVisible();
    const campo = screen.getByLabelText('Costo por unidad');
    expect(campo).toHaveValue('800');
    expect(screen.queryByText(/costo actual del artículo/)).not.toBeInTheDocument();
    await userEvent.clear(campo);
    await userEvent.type(campo, '8000');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar costo' }));
    await waitFor(() => expect(state.body).toEqual({ costo: 8000 }));
  });

  it('con una sugerencia la precarga y explica de dónde sale', async () => {
    abrir({ repuesto: { ...repuesto, costoSugerido: 1234.5 } });
    const campo = await screen.findByLabelText('Costo por unidad');
    expect(campo).toHaveValue('1.234,5');
    expect(campo).toHaveAccessibleDescription('Es el costo actual del artículo en el inventario. Cambialo si en su momento pagaste otro precio.');
  });

  it('guarda la sugerencia con decimales sin tocarla, tal cual', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const patch = capturarPatch();
    abrir({ repuesto: { ...repuesto, costoSugerido: 1234.5 }, onClose });
    await user.click(await screen.findByRole('button', { name: 'Guardar costo' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(patch.body).toEqual({ costo: 1234.5 });
  });

  it('guarda un costo escrito a mano con centavos', async () => {
    const user = userEvent.setup();
    const patch = capturarPatch();
    abrir();
    await user.type(await screen.findByLabelText('Costo por unidad'), '2500,75');
    await user.click(screen.getByRole('button', { name: 'Guardar costo' }));
    await waitFor(() => expect(patch.body).toEqual({ costo: 2500.75 }));
  });

  it('0 es un costo válido y se manda', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const patch = capturarPatch();
    abrir({ onClose });
    await user.type(await screen.findByLabelText('Costo por unidad'), '0');
    await user.click(screen.getByRole('button', { name: 'Guardar costo' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(patch.body).toEqual({ costo: 0 });
  });

  it('vacío no se manda: pide el costo y avisa que 0 sirve', async () => {
    const user = userEvent.setup();
    const patch = capturarPatch();
    abrir();
    await user.click(await screen.findByRole('button', { name: 'Guardar costo' }));
    expect(await screen.findByText('Ingresá el costo. Si no te costó nada, poné 0.')).toBeVisible();
    expect(screen.getByLabelText('Costo por unidad')).toBeInvalid();
    expect(patch.llamadas).toBe(0);
  });

  it('un error del servidor se ve en el campo, deja el diálogo abierto y conserva lo escrito', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    capturarPatch(400);
    abrir({ onClose });
    await user.type(await screen.findByLabelText('Costo por unidad'), '300');
    await user.click(screen.getByRole('button', { name: 'Guardar costo' }));

    expect(await screen.findByText('El costo no puede ser negativo')).toBeVisible();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Costo por unidad')).toHaveValue('300');
    expect(screen.getByRole('button', { name: 'Guardar costo' })).toBeEnabled();
  });

  it('mientras guarda bloquea el botón y lo dice', async () => {
    const user = userEvent.setup();
    let liberar!: () => void;
    server.use(http.patch(`${API}/repuestos/5/costo`, async () => {
      await new Promise<void>((resolve) => { liberar = resolve; });
      return HttpResponse.json({ id: 5, costo: 10 });
    }));
    abrir();
    await user.type(await screen.findByLabelText('Costo por unidad'), '10');
    await user.click(screen.getByRole('button', { name: 'Guardar costo' }));
    expect(await screen.findByRole('button', { name: 'Guardando…' })).toBeDisabled();
    liberar();
  });

  it('pide confirmar antes de descartar un costo escrito', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    abrir({ onClose });
    await user.type(await screen.findByLabelText('Costo por unidad'), '10');
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(await screen.findByRole('dialog', { name: /¿descartar los cambios\?/i })).toBeVisible();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('cerrar sin escribir nada no pregunta', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    abrir({ onClose });
    await user.click(await screen.findByRole('button', { name: 'Cancelar' }));
    expect(onClose).toHaveBeenCalled();
  });
  describe('costo en dólares', () => {
    const dolares = async (user: ReturnType<typeof userEvent.setup>) => {
      const boton = await screen.findByRole('button', { name: /dólares/i });
      await waitFor(() => expect(boton).toBeEnabled());
      await user.click(boton);
    };

    it('un administrador ve el interruptor con pesos elegido', async () => {
      entrarComo('ROLE_ADMIN');
      mockPreciosConfig();
      abrir();
      expect(await screen.findByRole('group', { name: 'Moneda del costo' })).toBeVisible();
      expect(screen.getByRole('button', { name: /pesos/i })).toHaveAttribute('aria-pressed', 'true');
    });

    it('en US$ convierte con el dólar en uso y manda pesos', async () => {
      const user = userEvent.setup();
      entrarComo('ROLE_ADMIN');
      mockPreciosConfig();
      const patch = capturarPatch();
      abrir();
      await dolares(user);
      await user.type(screen.getByLabelText('Costo por unidad'), '20');
      expect((await screen.findByText(/Dólar del 18\/12/)).textContent?.replace(/\u00a0/g, ' ')).toBe(
        'US$ 20 × $ 1.649,18 = $ 32.983,60. Dólar del 18/12.',
      );
      await user.click(screen.getByRole('button', { name: 'Guardar costo' }));
      await waitFor(() => expect(patch.body).toEqual({ costo: 32983.6 }));
    });

    it('al pasar a US$ no reinterpreta el costo sugerido que estaba en pesos', async () => {
      const user = userEvent.setup();
      entrarComo('ROLE_ADMIN');
      mockPreciosConfig();
      const patch = capturarPatch();
      abrir({ repuesto: { ...repuesto, costoSugerido: 1234.5 } });
      await dolares(user);
      expect(screen.getByLabelText('Costo por unidad')).toHaveValue('');
      await user.click(screen.getByRole('button', { name: 'Guardar costo' }));
      expect(await screen.findByText('Ingresá el costo. Si no te costó nada, poné 0.')).toBeVisible();
      expect(patch.llamadas).toBe(0);
    });

    it('sin cotización apaga US$ y dice por qué', async () => {
      entrarComo('ROLE_ADMIN');
      mockPreciosConfig(SIN_DOLAR);
      abrir();
      expect(await screen.findByText(/Todavía no hay cotización del dólar/)).toBeVisible();
      expect(screen.getByRole('button', { name: /dólares/i })).toBeDisabled();
    });

    it('sin cotización ofrece cargar el propio dólar sin perder lo escrito', async () => {
      const user = userEvent.setup();
      entrarComo('ROLE_ADMIN');
      mockPreciosConfig(SIN_DOLAR);
      abrir();
      await user.type(await screen.findByLabelText('Costo por unidad'), '300');
      await user.click(await screen.findByRole('button', { name: 'Cargar mi dólar' }));
      expect(await screen.findByRole('dialog', { name: 'Dólar y precios' })).toBeVisible();
      await user.click(screen.getByRole('button', { name: 'Cancelar' }));
      await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Dólar y precios' })).not.toBeInTheDocument());
      expect(screen.getByLabelText('Costo por unidad')).toHaveValue('300');
    });

    it('sin sesión de administrador no hay interruptor ni se pide la cotización', async () => {
      entrarComo('ROLE_USER');
      const pedidos = mockPreciosConfig();
      abrir();
      await screen.findByLabelText('Costo por unidad');
      expect(screen.queryByRole('group', { name: 'Moneda del costo' })).not.toBeInTheDocument();
      expect(pedidos.count).toBe(0);
    });
  });
});
