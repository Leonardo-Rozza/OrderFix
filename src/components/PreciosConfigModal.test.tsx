import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server, API } from '../test/server';
import { renderWithProviders } from '../test/renderWithProviders';
import { entrarComo } from '../test/entrarComo';
import { CONFIG_OFICIAL, SIN_DOLAR, SIN_RECARGO, mockPreciosConfig } from '../test/preciosFixtures';
import { PreciosConfigModal } from './PreciosConfigModal';
import type { PreciosConfig } from '../types';

const sinNbsp = (texto: string | null) => (texto ?? '').replace(/\u00a0/g, ' ');

const guardarCapturando = (respuesta: PreciosConfig = CONFIG_OFICIAL) => {
  const capturado: { body?: unknown } = {};
  server.use(http.put(`${API}/precios/config`, async ({ request }) => {
    capturado.body = await request.json();
    return HttpResponse.json(respuesta);
  }));
  return capturado;
};

const abrir = async (config: PreciosConfig = CONFIG_OFICIAL) => {
  mockPreciosConfig(config);
  const onClose = vi.fn();
  renderWithProviders(<PreciosConfigModal isOpen onClose={onClose} />);
  await screen.findByRole('radio', { name: /dólar oficial/i });
  return { onClose };
};

beforeEach(() => entrarComo('ROLE_ADMIN'));

describe('PreciosConfigModal', () => {
  it('muestra el dólar oficial con su valor y fecha, y el recargo actual', async () => {
    await abrir();
    expect(screen.getByRole('dialog', { name: 'Dólar y precios' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Qué dólar usar' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /dólar oficial \(banco central\)/i })).toBeChecked();
    expect(sinNbsp(screen.getByText(/1\.649,18/).textContent)).toContain('Dólar del 18/12');
    expect(screen.getByLabelText(/cuánto le sumás al costo/i)).toHaveValue('40');
  });

  it('muestra un ejemplo vivo con el recargo escrito', async () => {
    const user = userEvent.setup();
    await abrir();
    expect(sinNbsp(screen.getByText(/Un repuesto que te cuesta/).textContent)).toBe(
      'Un repuesto que te cuesta $ 10.000 se sugiere a $ 14.000',
    );
    const recargo = screen.getByLabelText(/cuánto le sumás al costo/i);
    await user.clear(recargo);
    await user.type(recargo, '12,5');
    expect(sinNbsp(screen.getByText(/Un repuesto que te cuesta/).textContent)).toBe(
      'Un repuesto que te cuesta $ 10.000 se sugiere a $ 11.300',
    );
    await user.clear(recargo);
    expect(screen.queryByText(/Un repuesto que te cuesta/)).not.toBeInTheDocument();
    expect(screen.getByText(/Si lo dejás vacío no te sugerimos precios/)).toBeVisible();
  });

  it('con el dólar oficial guarda dolarPropio en null y el recargo', async () => {
    const user = userEvent.setup();
    const capturado = guardarCapturando();
    const { onClose } = await abrir();
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(capturado.body).toEqual({ dolarPropio: null, recargo: 40 }));
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  });

  it('con mi propio dólar guarda su valor', async () => {
    const user = userEvent.setup();
    const capturado = guardarCapturando();
    await abrir();
    await user.click(screen.getByRole('radio', { name: /mi propio dólar/i }));
    await user.type(screen.getByLabelText(/valor de mi dólar/i), '1500,5');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(capturado.body).toEqual({ dolarPropio: 1500.5, recargo: 40 }));
  });

  it('abre con el dólar propio elegido y cargado cuando es el que está en uso', async () => {
    await abrir({
      ...CONFIG_OFICIAL,
      dolar: { valor: 1500, origen: 'PROPIO', fecha: '2026-12-10', desactualizado: false },
      dolarPropio: 1500,
    });
    expect(screen.getByRole('radio', { name: /mi propio dólar/i })).toBeChecked();
    expect(screen.getByLabelText(/valor de mi dólar/i)).toHaveValue('1.500');
  });

  it('un recargo vacío se guarda como null', async () => {
    const user = userEvent.setup();
    const capturado = guardarCapturando();
    await abrir();
    await user.clear(screen.getByLabelText(/cuánto le sumás al costo/i));
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(capturado.body).toEqual({ dolarPropio: null, recargo: null }));
  });

  it('sin recargo definido abre vacío y lo explica', async () => {
    await abrir(SIN_RECARGO);
    expect(screen.getByLabelText(/cuánto le sumás al costo/i)).toHaveValue('');
    expect(screen.getByText(/Si lo dejás vacío no te sugerimos precios/)).toBeVisible();
  });

  it('exige el valor cuando se elige el dólar propio', async () => {
    const user = userEvent.setup();
    const capturado = guardarCapturando();
    await abrir();
    await user.click(screen.getByRole('radio', { name: /mi propio dólar/i }));
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('Escribí cuánto vale tu dólar, entre $ 1 y $ 9.999,99')).toBeVisible();
    expect(capturado.body).toBeUndefined();
  });

  it('rechaza un dólar propio en cero', async () => {
    const user = userEvent.setup();
    await abrir();
    await user.click(screen.getByRole('radio', { name: /mi propio dólar/i }));
    await user.type(screen.getByLabelText(/valor de mi dólar/i), '0');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('Escribí cuánto vale tu dólar, entre $ 1 y $ 9.999,99')).toBeVisible();
  });

  it.each([
    ['1001', 'El máximo es 1.000 %'],
    ['-5', 'Escribí un número de 0 en adelante'],
    ['1,2,3', 'Escribí un número de 0 en adelante'],
    ['12,345', 'Máximo 2 decimales'],
  ])('valida el recargo %s', async (texto, mensaje) => {
    const user = userEvent.setup();
    const capturado = guardarCapturando();
    await abrir();
    const recargo = screen.getByLabelText(/cuánto le sumás al costo/i);
    await user.clear(recargo);
    await user.type(recargo, texto);
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText(mensaje)).toBeVisible();
    expect(capturado.body).toBeUndefined();
  });

  it('acepta un recargo de 0', async () => {
    const user = userEvent.setup();
    const capturado = guardarCapturando();
    await abrir();
    const recargo = screen.getByLabelText(/cuánto le sumás al costo/i);
    await user.clear(recargo);
    await user.type(recargo, '0');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(capturado.body).toEqual({ dolarPropio: null, recargo: 0 }));
  });

  it('dice con palabras simples que el dólar del Banco Central está viejo', async () => {
    await abrir({
      ...CONFIG_OFICIAL,
      dolar: { valor: 1600, origen: 'OFICIAL', fecha: '2026-12-01', desactualizado: true },
      dolarOficial: { valor: 1600, fecha: '2026-12-01' },
    });
    expect(screen.getByText(/El dólar del Banco Central está viejo/)).toBeVisible();
    expect(screen.getByText(/lo último que publicaron es del 01\/12/)).toBeVisible();
    expect(screen.getByText(/cargá tu propio dólar/)).toBeVisible();
  });

  it('no avisa nada si el dólar oficial está al día', async () => {
    await abrir();
    expect(screen.queryByText(/está viejo/)).not.toBeInTheDocument();
  });

  it('sin dólar oficial publicado apaga esa opción y lo dice', async () => {
    await abrir(SIN_DOLAR);
    expect(screen.getByRole('radio', { name: /dólar oficial/i })).toBeDisabled();
    expect(screen.getByText(/Todavía no hay una cotización del Banco Central/)).toBeVisible();
    expect(screen.getByRole('radio', { name: /mi propio dólar/i })).toBeChecked();
  });

  it('muestra los errores del servidor en su campo y no cierra', async () => {
    const user = userEvent.setup();
    server.use(http.put(`${API}/precios/config`, () => HttpResponse.json({
      status: 400,
      code: 'VALIDACION_FALLIDA',
      message: 'Datos inválidos',
      details: { campos: { recargo: 'El recargo no puede superar 1000', dolarPropio: 'Dólar fuera de rango' } },
    }, { status: 400 })));
    const { onClose } = await abrir();
    await user.click(screen.getByRole('radio', { name: /mi propio dólar/i }));
    await user.type(screen.getByLabelText(/valor de mi dólar/i), '1500');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('El recargo no puede superar 1000')).toBeVisible();
    expect(screen.getByText('Dólar fuera de rango')).toBeVisible();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('si no se puede leer la configuración lo dice y permite reintentar', async () => {
    const user = userEvent.setup();
    let falla = true;
    server.use(http.get(`${API}/precios/config`, () => (
      falla ? HttpResponse.json({ message: 'x' }, { status: 500 }) : HttpResponse.json(CONFIG_OFICIAL)
    )));
    renderWithProviders(<PreciosConfigModal isOpen onClose={vi.fn()} />);
    expect(await screen.findByText('No pudimos cargar la configuración de precios.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();
    falla = false;
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('radio', { name: /dólar oficial/i })).toBeInTheDocument();
  });

  it('cancelar cierra sin guardar', async () => {
    const user = userEvent.setup();
    const capturado = guardarCapturando();
    const { onClose } = await abrir();
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onClose).toHaveBeenCalledOnce();
    expect(capturado.body).toBeUndefined();
  });

  it('un empleado no pide la configuración', async () => {
    entrarComo('ROLE_USER');
    const pedidos = mockPreciosConfig();
    renderWithProviders(<PreciosConfigModal isOpen onClose={vi.fn()} />);
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(pedidos.count).toBe(0);
  });

  it('cerrado no pide nada', async () => {
    const pedidos = mockPreciosConfig();
    renderWithProviders(<PreciosConfigModal isOpen={false} onClose={vi.fn()} />);
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(pedidos.count).toBe(0);
  });
});
