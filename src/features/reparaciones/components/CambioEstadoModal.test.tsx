import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CambioEstadoModal } from './CambioEstadoModal';
import type { Reparacion } from '../types';

const completado: Reparacion = {
  id: 7,
  equipoId: 3,
  equipoMarca: 'Apple',
  equipoModelo: 'iPhone 13',
  descripcionProblema: 'No enciende',
  estado: 'COMPLETADO',
  precioEstimado: 50000,
  precioFinal: null,
  fechaIngreso: '2026-08-20',
  fechaEstimadaEntrega: null,
  fechaEntrega: null,
  numeroOrden: 'ORD-2026-0007',
  totalRepuestos: 10000,
  cobrado: 0,
  transicionesPermitidas: ['EN_PROCESO', 'ENTREGADO', 'ABANDONADO'],
};

const renderModal = (reparacion: Reparacion, props: Partial<Parameters<typeof CambioEstadoModal>[0]> = {}) => {
  const onConfirm = vi.fn();
  const onClose = vi.fn();
  render(
    <CambioEstadoModal
      reparacion={reparacion}
      controlaCobros
      pending={false}
      onClose={onClose}
      onConfirm={onConfirm}
      {...props}
    />,
  );
  return { onConfirm, onClose, dialog: screen.getByRole('dialog', { name: 'Cambiar estado' }) };
};

describe('CambioEstadoModal', () => {
  it('ofrece sólo los estados permitidos, con su descripción y sin nombres de enum', () => {
    const { dialog } = renderModal(completado);

    const radios = within(dialog).getAllByRole('radio');
    expect(radios.map((radio) => radio.getAttribute('value'))).toEqual(['EN_PROCESO', 'ENTREGADO', 'ABANDONADO']);
    expect(within(dialog).getByRole('radio', { name: 'Entregado' })).toHaveAccessibleDescription(/\S/);
    expect(dialog).not.toHaveTextContent(/[A-Z]{2,}_[A-Z_]+/);
  });

  it('desde Completado, volver a En proceso se explica como una falla encontrada antes de entregar', () => {
    const { dialog } = renderModal(completado);

    expect(within(dialog).getByRole('radio', { name: 'En proceso' })).toHaveAccessibleDescription(
      'Volver a reparar: se encontró una falla antes de entregar.',
    );
  });

  it('preselecciona sólo un estado permitido aunque el siguiente natural no lo sea', () => {
    const { dialog } = renderModal({ ...completado, estado: 'INGRESADO', transicionesPermitidas: ['CANCELADO', 'EN_PROCESO'] });

    expect(within(dialog).getByRole('radio', { name: 'Cancelado' })).toBeChecked();
    expect(within(dialog).getByRole('radio', { name: 'En proceso' })).not.toBeChecked();
  });

  it('describe cada destino con el texto del taller (Listo sin reparar)', () => {
    const { dialog } = renderModal({
      ...completado, estado: 'EN_PROCESO', transicionesPermitidas: ['LISTO_SIN_REPARAR', 'COMPLETADO'],
    });

    expect(within(dialog).getByRole('radio', { name: 'Listo sin reparar' })).toHaveAccessibleDescription(
      'El equipo se devuelve sin arreglar; queda listo para retirar.',
    );
  });

  it('entrega sin ningún precio: lo pide vacío en el mismo diálogo y no deja seguir vacío', async () => {
    const user = userEvent.setup();
    const sinPrecio = { ...completado, precioEstimado: null, totalRepuestos: null };
    const { dialog, onConfirm } = renderModal(sinPrecio, { estadoInicial: 'ENTREGADO', controlaCobros: false });

    const precio = within(dialog).getByLabelText(/Precio final/);
    expect(precio).toHaveValue('');
    expect(precio).toHaveAccessibleDescription(/Usá \$0 para garantías o trabajos sin cargo/);
    await user.click(within(dialog).getByRole('button', { name: 'Entregar' }));

    expect(await within(dialog).findByText(/Cargá el precio final para entregar/)).toBeVisible();
    expect(precio).toHaveAttribute('aria-invalid', 'true');
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('entrega con presupuesto: precarga el precio final con el estimado y se puede editar', async () => {
    const user = userEvent.setup();
    const { dialog, onConfirm } = renderModal(completado, { estadoInicial: 'ENTREGADO', controlaCobros: false });

    const precio = within(dialog).getByLabelText(/Precio final/);
    expect(precio).toHaveValue('50.000');
    expect(precio).toHaveAccessibleDescription(/Usá \$0 para garantías o trabajos sin cargo/);
    await user.click(within(dialog).getByRole('button', { name: 'Entregar' }));
    expect(onConfirm).toHaveBeenCalledWith({ estado: 'ENTREGADO', precioFinal: 50000 });
  });

  it('la precarga cuenta en el saldo: estimado más repuestos, menos lo cobrado', async () => {
    const user = userEvent.setup();
    const { dialog } = renderModal({ ...completado, cobrado: 20000 }, { estadoInicial: 'ENTREGADO' });

    await user.click(within(dialog).getByRole('button', { name: 'Entregar' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent(/\$\s?40\.000 pendiente de cobro/);
  });

  it('acepta $0 como precio final (garantías y trabajos sin cargo)', async () => {
    const user = userEvent.setup();
    const { dialog, onConfirm } = renderModal(completado, { estadoInicial: 'ENTREGADO', controlaCobros: false });

    const precio = within(dialog).getByLabelText(/Precio final/);
    await user.clear(precio);
    await user.type(precio, '0');
    await user.click(within(dialog).getByRole('button', { name: 'Entregar' }));

    expect(onConfirm).toHaveBeenCalledWith({ estado: 'ENTREGADO', precioFinal: 0 });
  });

  it('no pide precio si la orden ya lo tiene y entrega directo cuando no queda saldo', async () => {
    const user = userEvent.setup();
    const pagada = { ...completado, precioFinal: 40000, cobrado: 50000 };
    const { dialog, onConfirm } = renderModal(pagada, { estadoInicial: 'ENTREGADO' });

    expect(within(dialog).queryByLabelText(/Precio final/)).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Entregar' }));

    expect(onConfirm).toHaveBeenCalledWith({ estado: 'ENTREGADO', precioFinal: undefined });
  });

  it('con saldo pendiente pide confirmar la entrega diciendo cuánto falta cobrar', async () => {
    const user = userEvent.setup();
    const conSaldo = { ...completado, precioFinal: 40000, cobrado: 15000 };
    const { dialog, onConfirm } = renderModal(conSaldo, { estadoInicial: 'ENTREGADO' });

    await user.click(within(dialog).getByRole('button', { name: 'Entregar' }));

    expect(onConfirm).not.toHaveBeenCalled();
    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      /Se entrega con \$\s?35\.000 pendiente de cobro\. ¿Confirmás la entrega\?/,
    );
    await user.click(within(dialog).getByRole('button', { name: 'Confirmar entrega' }));
    expect(onConfirm).toHaveBeenCalledWith({ estado: 'ENTREGADO', precioFinal: undefined });
  });

  it('el saldo incluye el precio final recién cargado y los repuestos; Volver no entrega', async () => {
    const user = userEvent.setup();
    const { dialog, onConfirm } = renderModal({ ...completado, cobrado: 5000 }, { estadoInicial: 'ENTREGADO' });

    const precio = within(dialog).getByLabelText(/Precio final/);
    await user.clear(precio);
    await user.type(precio, '30000');
    await user.click(within(dialog).getByRole('button', { name: 'Entregar' }));

    expect(within(dialog).getByRole('alert')).toHaveTextContent(/\$\s?35\.000 pendiente de cobro/);
    await user.click(within(dialog).getByRole('button', { name: 'Volver' }));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(within(dialog).getByLabelText(/Precio final/)).toHaveValue('30.000');
  });

  it('sin cobros habilitados (plan FREE) no inventa un saldo pendiente', async () => {
    const user = userEvent.setup();
    const { dialog, onConfirm } = renderModal({ ...completado, precioFinal: 40000 }, {
      estadoInicial: 'ENTREGADO', controlaCobros: false,
    });

    await user.click(within(dialog).getByRole('button', { name: 'Entregar' }));

    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it('un cambio común se confirma con el estado elegido', async () => {
    const user = userEvent.setup();
    const { dialog, onConfirm } = renderModal({ ...completado, estado: 'INGRESADO', transicionesPermitidas: ['EN_DIAGNOSTICO', 'CANCELADO'] });

    await user.click(within(dialog).getByRole('radio', { name: 'Cancelado' }));
    await user.click(within(dialog).getByRole('button', { name: 'Guardar estado' }));

    expect(onConfirm).toHaveBeenCalledWith({ estado: 'CANCELADO', precioFinal: undefined });
  });
});
