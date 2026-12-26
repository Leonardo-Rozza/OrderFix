import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server, API } from '../test/server';
import { PresupuestoFormModal } from './PresupuestoFormModal';
import { renderWithProviders } from '../test/renderWithProviders';

type Usuario = ReturnType<typeof userEvent.setup>;
const conDesglose = (user: Usuario) => user.click(screen.getByRole('button', { name: 'Con desglose' }));
const detalle = () => screen.getByLabelText(/^detalle/i);
/** Contesta el alta y devuelve lo que se mandó. */
const recibir = (reparacionId: number) => {
  const recibido: { body?: Record<string, unknown> & { items: Array<Record<string, unknown>> } } = {};
  server.use(http.post(`${API}/reparaciones/${reparacionId}/presupuestos`, async ({ request }) => {
    recibido.body = (await request.json()) as typeof recibido.body;
    return HttpResponse.json({ id: 20 }, { status: 201 });
  }));
  return recibido;
};
const crear = (user: Usuario) => user.click(screen.getByRole('button', { name: 'Crear presupuesto' }));

describe('PresupuestoFormModal — precio total', () => {
  it('abre con el precio total, sin enfocar ninguna lista, y crea el presupuesto con un solo dato', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const recibido = recibir(7);
    renderWithProviders(<PresupuestoFormModal isOpen onClose={onClose} reparacionId={7} />);

    expect(screen.getByRole('button', { name: 'Precio total' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(screen.getByText('El cliente ve solo el total.')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Precio total'), '50000');
    await crear(user);

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(recibido.body).toEqual({
      items: [{ descripcion: 'Precio total', cantidad: 1, precioUnitario: 50000, tipoItem: 'SIN_DESGLOSE' }],
      tipo: 'ORIGINAL', validezDias: 7,
    });
  });

  it('pide el precio y respeta el máximo', async () => {
    const user = userEvent.setup();
    renderWithProviders(<PresupuestoFormModal isOpen onClose={vi.fn()} reparacionId={7} />);

    await crear(user);
    expect(await screen.findByText('Cargá el precio')).toBeInTheDocument();
    // El propio campo no deja escribir más de ocho cifras, el máximo que se puede guardar.
    await user.type(screen.getByLabelText('Precio total'), '123456789');
    expect(screen.getByLabelText('Precio total')).toHaveValue('12.345.678');
  });

  it('cambiar de modo no ensucia el formulario ni arrastra errores del otro', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderWithProviders(<PresupuestoFormModal isOpen onClose={onClose} reparacionId={7} />);

    await crear(user);
    await screen.findByText('Cargá el precio');
    await conDesglose(user);
    expect(screen.queryByText('Cargá el precio')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});

describe('PresupuestoFormModal — con desglose', () => {
  it('la mano de obra no exige detalle: si queda vacío, figura "Mano de obra"', async () => {
    const user = userEvent.setup();
    const recibido = recibir(7);
    renderWithProviders(<PresupuestoFormModal isOpen onClose={vi.fn()} reparacionId={7} />);

    await conDesglose(user);
    expect(screen.getByLabelText('Detalle (opcional)')).toHaveAttribute('placeholder', 'Mano de obra');
    await user.type(screen.getByLabelText(/precio unitario/i), '35000');
    await crear(user);

    await waitFor(() => expect(recibido.body).toBeDefined());
    expect(recibido.body!.items).toEqual([
      { descripcion: 'Mano de obra', cantidad: 1, precioUnitario: 35000, tipoItem: 'MANO_DE_OBRA' },
    ]);
  });

  it('un repuesto sí pide qué es, aunque también falte el precio, y al pasar a mano de obra deja de pedirlo', async () => {
    const user = userEvent.setup();
    renderWithProviders(<PresupuestoFormModal isOpen onClose={vi.fn()} reparacionId={7} />);

    await conDesglose(user);
    await user.selectOptions(screen.getByRole('combobox', { name: 'Tipo de ítem' }), 'REPUESTO');
    await user.type(detalle(), '   ');
    await crear(user);
    expect(await screen.findByText('Escribí qué repuesto es')).toBeInTheDocument();
    expect(screen.getByText('Cargá el precio')).toBeInTheDocument();

    await user.selectOptions(screen.getByRole('combobox', { name: 'Tipo de ítem' }), 'MANO_DE_OBRA');
    expect(screen.queryByText('Escribí qué repuesto es')).not.toBeInTheDocument();
  });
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
    await conDesglose(user);

    const submit = screen.getByRole('button', { name: /crear presupuesto/i });
    expect(submit).toHaveAttribute('form', 'presupuesto-form');
    expect(screen.queryByRole('button', { name: /quitar ítem/i })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /agregar ítem/i }));
    expect(screen.getAllByRole('button', { name: /quitar ítem/i })[1]).toHaveClass('h-11', 'w-11');
    await user.click(screen.getAllByRole('button', { name: /quitar ítem/i })[1]);

    await user.type(screen.getByLabelText(/^detalle/i), '  Pin de carga  ');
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

  it('protege filas agregadas y vuelve a limpio al quitar la fila nueva', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderWithProviders(<PresupuestoFormModal isOpen onClose={onClose} reparacionId={8} />);
    await conDesglose(user);

    await user.click(screen.getByRole('button', { name: /agregar ítem/i }));
    expect(screen.getAllByLabelText(/^detalle/i)).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.getByRole('dialog', { name: '¿Descartar los cambios?' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Seguir editando' }));
    await user.click(screen.getAllByRole('button', { name: /quitar ítem/i })[1]);
    expect(screen.getAllByLabelText(/^detalle/i)).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(onClose).toHaveBeenCalledOnce();
    expect(screen.queryByRole('dialog', { name: '¿Descartar los cambios?' })).not.toBeInTheDocument();
  });

  it('limpia la calidad al volver a mano de obra y recupera el baseline', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderWithProviders(<PresupuestoFormModal isOpen onClose={onClose} reparacionId={8} />);
    await conDesglose(user);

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
    await conDesglose(user);

    const detalle = screen.getByLabelText(/^detalle/i);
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
    await conDesglose(user);

    const detalle = screen.getByLabelText(/^detalle/i);
    await user.type(detalle, 'Cambio de módulo');
    await user.type(screen.getByLabelText(/precio unitario/i), '12000');
    await user.click(screen.getByRole('button', { name: /crear presupuesto/i }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Crear presupuesto' })).toBeEnabled());

    expect(detalle).toHaveValue('Cambio de módulo');
    expect(onClose).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.getByRole('dialog', { name: '¿Descartar los cambios?' })).toBeInTheDocument();
  });

  it('el adicional es optativo, y explica qué hace con la reparación', async () => {
    const user = userEvent.setup();
    const recibido = recibir(8);
    renderWithProviders(<PresupuestoFormModal isOpen onClose={vi.fn()} reparacionId={8} />);

    const adicional = screen.getByRole('checkbox', { name: 'Es un adicional (opcional)' });
    expect(adicional).not.toBeChecked();
    expect(screen.getByText('Al crearlo, la reparación pasa a Presupuestado.')).toBeInTheDocument();
    await user.click(adicional);
    expect(screen.getByText('Al crearlo, la reparación pasa a Esperando adicional.')).toBeInTheDocument();
    expect(screen.queryByText('Al crearlo, la reparación pasa a Presupuestado.')).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Precio total'), '9000');
    await crear(user);
    await waitFor(() => expect(recibido.body).toMatchObject({ tipo: 'ADICIONAL' }));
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
    await conDesglose(user);

    await user.type(screen.getByLabelText(/^detalle/i), 'Pin');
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
    await conDesglose(user);

    await user.type(screen.getByLabelText(/^detalle/i), 'Pin');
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
    await conDesglose(user);

    const add = screen.getByRole('button', { name: /agregar ítem/i });
    for (let i = 0; i < 49; i += 1) await user.click(add);

    expect(screen.getAllByLabelText(/^detalle/i)).toHaveLength(50);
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
    await conDesglose(user);

    await user.type(screen.getByLabelText(/^detalle/i), 'Mano');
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
