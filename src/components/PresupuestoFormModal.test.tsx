import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server, API } from '../test/server';
import { PresupuestoFormModal } from './PresupuestoFormModal';
import { renderWithProviders } from '../test/renderWithProviders';

describe('PresupuestoFormModal', () => {
  it('envía desde el footer, recorta el detalle y expone controles táctiles etiquetados', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    let body: Record<string, unknown> | undefined;
    server.use(
      http.post(`${API}/reparaciones/7/presupuestos`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ id: 20, ...body }, { status: 201 });
      }),
    );

    renderWithProviders(<PresupuestoFormModal isOpen onClose={onClose} reparacionId={7} />);

    const submit = screen.getByRole('button', { name: /crear presupuesto/i });
    expect(submit).toHaveAttribute('form', 'presupuesto-form');
    expect(screen.getByRole('button', { name: /quitar ítem/i })).toHaveClass('h-11', 'w-11');

    await user.type(screen.getByLabelText(/^detalle$/i), '  Pin de carga  ');
    await user.type(screen.getByLabelText(/precio unitario/i), '12000');
    await user.click(submit);

    await waitFor(() => expect(body).toBeDefined());
    expect(body).toMatchObject({
      items: [{ descripcion: 'Pin de carga', cantidad: 1, precioUnitario: 12000, tipoItem: 'MANO_DE_OBRA' }],
      tipo: 'ORIGINAL',
      validezDias: 7,
    });
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(screen.queryByRole('dialog', { name: '¿Descartar los cambios?' })).not.toBeInTheDocument();
  });

  it('rechaza detalles compuestos sólo por espacios', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderWithProviders(<PresupuestoFormModal isOpen onClose={onClose} reparacionId={8} />);

    await user.type(screen.getByLabelText(/^detalle$/i), '   ');
    await user.type(screen.getByLabelText(/precio unitario/i), '100');
    await user.click(screen.getByRole('button', { name: /crear presupuesto/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/escribí el detalle del ítem/i);
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.getByRole('dialog', { name: '¿Descartar los cambios?' })).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('protege filas agregadas y vuelve a limpio al quitar la fila nueva', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderWithProviders(<PresupuestoFormModal isOpen onClose={onClose} reparacionId={8} />);

    await user.click(screen.getByRole('button', { name: /agregar ítem/i }));
    expect(screen.getAllByLabelText(/^detalle$/i)).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.getByRole('dialog', { name: '¿Descartar los cambios?' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Seguir editando' }));
    await user.click(screen.getAllByRole('button', { name: /quitar ítem/i })[1]);
    expect(screen.getAllByLabelText(/^detalle$/i)).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(onClose).toHaveBeenCalledOnce();
    expect(screen.queryByRole('dialog', { name: '¿Descartar los cambios?' })).not.toBeInTheDocument();
  });

  it('limpia la calidad al volver a mano de obra y recupera el baseline', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderWithProviders(<PresupuestoFormModal isOpen onClose={onClose} reparacionId={8} />);

    const tipoItem = screen.getByRole('combobox', { name: 'Tipo de ítem' });
    await user.selectOptions(tipoItem, 'REPUESTO');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Calidad del repuesto' }), 'ORIGINAL');

    await user.selectOptions(tipoItem, 'MANO_DE_OBRA');
    expect(screen.queryByRole('combobox', { name: 'Calidad del repuesto' })).not.toBeInTheDocument();

    await user.selectOptions(tipoItem, 'REPUESTO');
    expect(screen.getByRole('combobox', { name: 'Calidad del repuesto' })).toHaveValue('');
    await user.selectOptions(tipoItem, 'MANO_DE_OBRA');
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(onClose).toHaveBeenCalledOnce();
    expect(screen.queryByRole('dialog', { name: '¿Descartar los cambios?' })).not.toBeInTheDocument();
  });

  it('conserva la edición de un ítem al cancelar el descarte', async () => {
    const user = userEvent.setup();
    renderWithProviders(<PresupuestoFormModal isOpen onClose={vi.fn()} reparacionId={8} />);

    const detalle = screen.getByLabelText(/^detalle$/i);
    await user.type(detalle, 'Cambio de módulo');
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    await user.click(screen.getByRole('button', { name: 'Seguir editando' }));

    expect(detalle).toHaveValue('Cambio de módulo');
  });

  it('conserva los ítems y la protección si falla el envío', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    server.use(
      http.post(`${API}/reparaciones/11/presupuestos`, () => (
        HttpResponse.json({ message: 'Error temporal' }, { status: 500 })
      )),
    );
    renderWithProviders(<PresupuestoFormModal isOpen onClose={onClose} reparacionId={11} />);

    const detalle = screen.getByLabelText(/^detalle$/i);
    await user.type(detalle, 'Cambio de módulo');
    await user.type(screen.getByLabelText(/precio unitario/i), '12000');
    await user.click(screen.getByRole('button', { name: /crear presupuesto/i }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Crear presupuesto' })).toBeEnabled());

    expect(detalle).toHaveValue('Cambio de módulo');
    expect(onClose).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.getByRole('dialog', { name: '¿Descartar los cambios?' })).toBeInTheDocument();
  });

  it('explains what creating the budget does to the order, by type', async () => {
    const user = userEvent.setup();
    renderWithProviders(<PresupuestoFormModal isOpen onClose={vi.fn()} reparacionId={8} />);

    expect(screen.getByText('Al crearlo, la reparación pasa a Presupuestado.')).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Tipo'), 'ADICIONAL');
    expect(screen.getByText('Al crearlo, la reparación pasa a Esperando adicional.')).toBeInTheDocument();
    expect(screen.queryByText('Al crearlo, la reparación pasa a Presupuestado.')).not.toBeInTheDocument();
  });

  it('warns that a new budget replaces the pending one only when there is one', () => {
    const { unmount } = renderWithProviders(<PresupuestoFormModal isOpen onClose={vi.fn()} reparacionId={8} />);
    expect(screen.queryByText(/Reemplaza al presupuesto pendiente/)).not.toBeInTheDocument();
    unmount();

    renderWithProviders(<PresupuestoFormModal isOpen onClose={vi.fn()} reparacionId={8} hasPendingBudget />);
    expect(screen.getByText('Reemplaza al presupuesto pendiente: el cliente solo podrá responder este.')).toBeInTheDocument();
  });

  it.each([
    ['cantidad', /^cantidad$/i, '10000', 'La cantidad máxima es 9999'],
    ['cantidad con decimales', /^cantidad$/i, '1.5', 'La cantidad tiene que ser un número entero'],
    ['validez', /validez/i, '366', 'Máx. 365'],
  ])('rejects %s outside what the backend accepts', async (_name, label, value, message) => {
    const user = userEvent.setup();
    renderWithProviders(<PresupuestoFormModal isOpen onClose={vi.fn()} reparacionId={8} />);

    await user.type(screen.getByLabelText(/^detalle$/i), 'Pin');
    await user.type(screen.getByLabelText(/precio unitario/i), '100');
    const field = screen.getByLabelText(label);
    await user.clear(field);
    await user.type(field, value);
    await user.click(screen.getByRole('button', { name: /crear presupuesto/i }));

    expect(await screen.findByText(message)).toBeInTheDocument();
  });

  it('rejects a total above 99.999.999,99', async () => {
    const user = userEvent.setup();
    renderWithProviders(<PresupuestoFormModal isOpen onClose={vi.fn()} reparacionId={8} />);

    await user.type(screen.getByLabelText(/^detalle$/i), 'Pin');
    await user.type(screen.getByLabelText(/precio unitario/i), '99999999');
    const cantidad = screen.getByLabelText(/^cantidad$/i);
    await user.clear(cantidad);
    await user.type(cantidad, '2');
    await user.click(screen.getByRole('button', { name: /crear presupuesto/i }));

    expect(await screen.findByText('El total no puede superar $ 99.999.999,99')).toBeInTheDocument();
  });

  it('stops adding items at 50 and says why', async () => {
    const user = userEvent.setup();
    renderWithProviders(<PresupuestoFormModal isOpen onClose={vi.fn()} reparacionId={8} />);

    const add = screen.getByRole('button', { name: /agregar ítem/i });
    for (let i = 0; i < 49; i += 1) await user.click(add);

    expect(screen.getAllByLabelText(/^detalle$/i)).toHaveLength(50);
    expect(add).toBeDisabled();
    expect(screen.getByText('Máximo 50 ítems por presupuesto.')).toBeInTheDocument();
  }, 20_000);

  it('sends calidad only for repuesto items', async () => {
    const user = userEvent.setup();
    let body: { items: Array<Record<string, unknown>> } | undefined;
    server.use(
      http.post(`${API}/reparaciones/8/presupuestos`, async ({ request }) => {
        body = (await request.json()) as typeof body;
        return HttpResponse.json({ id: 1 }, { status: 201 });
      }),
    );
    renderWithProviders(<PresupuestoFormModal isOpen onClose={vi.fn()} reparacionId={8} />);

    await user.type(screen.getByLabelText(/^detalle$/i), 'Mano');
    await user.type(screen.getByLabelText(/precio unitario/i), '100');
    await user.click(screen.getByRole('button', { name: /crear presupuesto/i }));

    await waitFor(() => expect(body).toBeDefined());
    expect(body!.items[0]).not.toHaveProperty('calidad');
  });

  it('avisa que la nota la ve el cliente en el link', () => {
    renderWithProviders(<PresupuestoFormModal isOpen onClose={vi.fn()} reparacionId={7} />);

    expect(screen.getByLabelText('Nota para el cliente (la ve en el link)')).toBeInTheDocument();
    expect(screen.queryByLabelText('Observaciones')).not.toBeInTheDocument();
  });
});
