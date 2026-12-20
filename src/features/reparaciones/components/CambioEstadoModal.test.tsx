import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { server, API } from '../../../test/server';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { CambioEstadoModal } from './CambioEstadoModal';
import type { Reparacion } from '../types';
import type { Repuesto } from '../../../types';

// Al cancelar, el diálogo lee los repuestos de la orden para ofrecer devolver los del inventario.
const repuestosDeLaOrden = (repuestos: Partial<Repuesto>[]) =>
  server.use(http.get(`${API}/repuestos/reparacion/:id`, () => HttpResponse.json(repuestos)));

beforeEach(() => repuestosDeLaOrden([]));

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
  renderWithProviders(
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

/** Cancelar espera a conocer los repuestos: el botón se habilita cuando ya se sabe qué devolver. */
const cancelarOrden = async (user: ReturnType<typeof userEvent.setup>, dialog: HTMLElement) => {
  const boton = within(dialog).getByRole('button', { name: 'Cancelar reparación' });
  await waitFor(() => expect(boton).toBeEnabled());
  await user.click(boton);
};

describe('CambioEstadoModal', () => {
  it('los botones viven en el pie del diálogo, no dentro del cuerpo que se desplaza', async () => {
    const user = userEvent.setup();
    const { dialog } = renderModal(completado, { estadoInicial: 'ENTREGADO' });

    for (const nombre of ['Cancelar', 'Entregar']) {
      expect(within(dialog).getByRole('button', { name: nombre }).closest('[data-modal-body]')).toBeNull();
    }
    await user.click(within(dialog).getByRole('button', { name: 'Entregar' }));
    // La vista de saldo pendiente también deja los botones fuera del cuerpo.
    for (const nombre of ['Volver', 'Confirmar entrega']) {
      expect(within(dialog).getByRole('button', { name: nombre }).closest('[data-modal-body]')).toBeNull();
    }
  });

  it('ofrece sólo los estados permitidos, con su descripción y sin nombres de enum', () => {
    const { dialog } = renderModal(completado);

    const radios = within(dialog).getAllByRole('radio');
    expect(radios.map((radio) => radio.getAttribute('value'))).toEqual(['EN_PROCESO', 'ENTREGADO', 'ABANDONADO']);
    expect(within(dialog).getByRole('radio', { name: 'Entregado' })).toHaveAccessibleDescription(/\S/);
    expect(dialog).not.toHaveTextContent(/[A-Z]{2,}_[A-Z_]+/);
  });

  it('marca con una etiqueta el estado que sigue en el camino normal, sin tocar el nombre del radio', () => {
    const { dialog } = renderModal({
      ...completado, estado: 'INGRESADO', transicionesPermitidas: ['EN_DIAGNOSTICO', 'PRESUPUESTADO', 'CANCELADO'],
    });

    const sigue = within(dialog).getByRole('radio', { name: 'En diagnóstico' });
    expect(sigue).toHaveAccessibleDescription(/Lo que sigue/);
    expect(within(dialog).getAllByText('Lo que sigue')).toHaveLength(1);
    expect(within(dialog).getByRole('radio', { name: 'Presupuestado' })).not.toHaveAccessibleDescription(/Lo que sigue/);
  });

  it('no etiqueta nada si el siguiente natural no está permitido', () => {
    const { dialog } = renderModal({ ...completado, estado: 'INGRESADO', transicionesPermitidas: ['CANCELADO', 'EN_PROCESO'] });
    expect(within(dialog).queryByText('Lo que sigue')).not.toBeInTheDocument();
  });

  it('avisa que sólo se ofrecen los estados a los que puede pasar', () => {
    const { dialog } = renderModal(completado);
    expect(within(dialog).getByText('Solo aparecen los estados a los que puede pasar desde acá.')).toBeVisible();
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

    await user.click(within(dialog).getByRole('radio', { name: 'En diagnóstico' }));
    await user.click(within(dialog).getByRole('button', { name: 'Guardar estado' }));

    expect(onConfirm).toHaveBeenCalledWith({ estado: 'EN_DIAGNOSTICO', precioFinal: undefined });
  });
});

describe('CambioEstadoModal — cancelar', () => {
  const ingresada: Reparacion = {
    ...completado, estado: 'INGRESADO', precioEstimado: 50000, totalRepuestos: 10000, cobrado: 0,
    transicionesPermitidas: ['EN_DIAGNOSTICO', 'CANCELADO'],
  };

  it('el cargo por revisión aparece sólo al elegir Cancelado, con su ayuda', async () => {
    const user = userEvent.setup();
    const { dialog } = renderModal(ingresada, { estadoInicial: 'EN_DIAGNOSTICO' });

    expect(within(dialog).queryByLabelText(/Cargo por revisión/)).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('radio', { name: 'Cancelado' }));

    const cargo = within(dialog).getByLabelText(/Cargo por revisión/);
    expect(cargo).toBeVisible();
    expect(cargo).toHaveAccessibleDescription(/Lo que le cobrás al cliente por revisar el equipo\. Puede ser 0\./);
    await user.click(within(dialog).getByRole('radio', { name: 'En diagnóstico' }));
    expect(within(dialog).queryByLabelText(/Cargo por revisión/)).not.toBeInTheDocument();
  });

  it('al cancelar, el botón de cerrar dice Volver para no confundirse con Cancelar orden', () => {
    const { dialog } = renderModal(ingresada, { estadoInicial: 'CANCELADO' });

    expect(within(dialog).getByRole('button', { name: 'Cancelar reparación' })).toBeVisible();
    expect(within(dialog).getByRole('button', { name: 'Volver' })).toBeVisible();
    expect(within(dialog).queryByRole('button', { name: 'Cancelar' })).not.toBeInTheDocument();
  });

  it('sin cobros previos parte en 0 y no dice que ya se cobró algo', () => {
    const { dialog } = renderModal(ingresada, { estadoInicial: 'CANCELADO' });

    expect(within(dialog).getByLabelText(/Cargo por revisión/)).toHaveValue('0');
    expect(dialog).not.toHaveTextContent(/Ya cobraste/);
  });

  it('con cobros previos propone lo ya cobrado (los repuestos no se suman al cancelar) y lo avisa', () => {
    const { dialog } = renderModal({ ...ingresada, cobrado: 25000 }, { estadoInicial: 'CANCELADO' });

    expect(within(dialog).getByLabelText(/Cargo por revisión/)).toHaveValue('25.000');
    expect(within(dialog).getByLabelText(/Cargo por revisión/)).toHaveAccessibleDescription(/Ya cobraste \$\s?25\.000\./);
  });

  it('propone lo cobrado aunque sea menor a los repuestos', () => {
    const { dialog } = renderModal({ ...ingresada, cobrado: 4000 }, { estadoInicial: 'CANCELADO' });

    expect(within(dialog).getByLabelText(/Cargo por revisión/)).toHaveValue('4.000');
  });

  it('la ayuda aclara que un repuesto encargado se suma al cargo', () => {
    const { dialog } = renderModal({ ...ingresada, cobrado: 4000 }, { estadoInicial: 'CANCELADO' });

    expect(within(dialog).getByLabelText(/Cargo por revisión/)).toHaveAccessibleDescription(
      /Lo que le cobrás al cliente por revisar el equipo\. Puede ser 0\. Si encargaste un repuesto y lo cobrás, sumalo acá\. Ya cobraste \$\s?4\.000\./,
    );
  });

  it('el cargo no usa el precio estimado ni el final como propuesta', () => {
    const { dialog } = renderModal({ ...ingresada, precioFinal: 30000 }, { estadoInicial: 'CANCELADO' });

    expect(within(dialog).getByLabelText(/Cargo por revisión/)).toHaveValue('0');
  });

  it('manda el cargo como precioFinal', async () => {
    const user = userEvent.setup();
    const { dialog, onConfirm } = renderModal(ingresada, { estadoInicial: 'CANCELADO' });

    const cargo = within(dialog).getByLabelText(/Cargo por revisión/);
    await user.clear(cargo);
    await user.type(cargo, '3500');
    await cancelarOrden(user, dialog);

    expect(onConfirm).toHaveBeenCalledWith({ estado: 'CANCELADO', precioFinal: 3500 });
  });

  it('acepta 0: se cancela sin cobrar la revisión', async () => {
    const user = userEvent.setup();
    const { dialog, onConfirm } = renderModal(ingresada, { estadoInicial: 'CANCELADO' });

    await cancelarOrden(user, dialog);

    expect(onConfirm).toHaveBeenCalledWith({ estado: 'CANCELADO', precioFinal: 0 });
  });

  it('vacío no se envía: pide indicar el cargo', async () => {
    const user = userEvent.setup();
    const { dialog, onConfirm } = renderModal(ingresada, { estadoInicial: 'CANCELADO' });

    await user.clear(within(dialog).getByLabelText(/Cargo por revisión/));
    await cancelarOrden(user, dialog);

    expect(onConfirm).not.toHaveBeenCalled();
    expect(await within(dialog).findByText(/Indicá cuánto le cobrás por la revisión/)).toBeVisible();
  });

  it('un valor negativo no puede escribirse: el campo sólo toma dígitos', async () => {
    const user = userEvent.setup();
    const { dialog, onConfirm } = renderModal(ingresada, { estadoInicial: 'CANCELADO' });

    const cargo = within(dialog).getByLabelText(/Cargo por revisión/);
    await user.clear(cargo);
    await user.type(cargo, '-500');
    expect(cargo).toHaveValue('500');
    await cancelarOrden(user, dialog);
    expect(onConfirm).toHaveBeenCalledWith({ estado: 'CANCELADO', precioFinal: 500 });
  });

  it('cancelar nunca pide confirmar saldo pendiente de entrega', async () => {
    const user = userEvent.setup();
    const { dialog, onConfirm } = renderModal({ ...ingresada, cobrado: 0 }, { estadoInicial: 'CANCELADO' });

    await cancelarOrden(user, dialog);

    expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
    expect(onConfirm).toHaveBeenCalledOnce();
  });
});

describe('CambioEstadoModal — repuestos del inventario al cancelar', () => {
  const ingresada: Reparacion = {
    ...completado, estado: 'INGRESADO', precioEstimado: 50000, totalRepuestos: 10000, cobrado: 0,
    transicionesPermitidas: ['EN_DIAGNOSTICO', 'CANCELADO'],
  };
  const pantalla: Partial<Repuesto> = { id: 11, nombre: 'Pantalla', articuloId: 3, cantidad: 2, stockDevuelto: false };
  const bateria: Partial<Repuesto> = { id: 12, nombre: 'Batería', articuloId: 4, cantidad: 1, stockDevuelto: false };
  const aMano: Partial<Repuesto> = { id: 13, nombre: 'Cable suelto', articuloId: null, cantidad: null, stockDevuelto: false };

  it('lista cada repuesto del inventario con "Devolver al stock" tildado por defecto', async () => {
    repuestosDeLaOrden([pantalla, bateria]);
    const { dialog } = renderModal(ingresada, { estadoInicial: 'CANCELADO' });

    const pantallaBox = await within(dialog).findByRole('checkbox', { name: /Pantalla × 2.*Devolver al stock/ });
    const bateriaBox = within(dialog).getByRole('checkbox', { name: /Batería × 1.*Devolver al stock/ });
    expect(pantallaBox).toBeChecked();
    expect(bateriaBox).toBeChecked();
    expect(dialog).toHaveTextContent('Lo que tildes vuelve al inventario. Destildá lo que ya no se puede reusar.');
  });

  it('no ofrece los repuestos cargados a mano ni los que ya volvieron al stock', async () => {
    repuestosDeLaOrden([pantalla, aMano, { ...bateria, stockDevuelto: true }]);
    const { dialog } = renderModal(ingresada, { estadoInicial: 'CANCELADO' });

    await within(dialog).findByRole('checkbox', { name: /Pantalla/ });
    expect(within(dialog).getAllByRole('checkbox')).toHaveLength(1);
    expect(dialog).not.toHaveTextContent('Cable suelto');
  });

  it('manda los ids de lo que se destildó', async () => {
    const user = userEvent.setup();
    repuestosDeLaOrden([pantalla, bateria]);
    const { dialog, onConfirm } = renderModal(ingresada, { estadoInicial: 'CANCELADO' });

    await user.click(await within(dialog).findByRole('checkbox', { name: /Batería/ }));
    await cancelarOrden(user, dialog);

    expect(onConfirm).toHaveBeenCalledWith({ estado: 'CANCELADO', precioFinal: 0, repuestosSinDevolver: [12] });
  });

  it('con todo tildado no manda lista: todo vuelve al stock', async () => {
    const user = userEvent.setup();
    repuestosDeLaOrden([pantalla]);
    const { dialog, onConfirm } = renderModal(ingresada, { estadoInicial: 'CANCELADO' });

    await within(dialog).findByRole('checkbox', { name: /Pantalla/ });
    await cancelarOrden(user, dialog);

    expect(onConfirm).toHaveBeenCalledOnce();
    expect(onConfirm.mock.calls[0][0]).not.toHaveProperty('repuestosSinDevolver');
  });

  it('sin repuestos del inventario no muestra nada extra', async () => {
    const user = userEvent.setup();
    repuestosDeLaOrden([aMano]);
    const { dialog, onConfirm } = renderModal(ingresada, { estadoInicial: 'CANCELADO' });

    await cancelarOrden(user, dialog);

    expect(within(dialog).queryByRole('checkbox')).not.toBeInTheDocument();
    expect(dialog).not.toHaveTextContent(/Devolver al stock|vuelve al inventario/);
    expect(onConfirm).toHaveBeenCalledWith({ estado: 'CANCELADO', precioFinal: 0 });
  });

  it('aparece sólo al elegir Cancelado', async () => {
    const user = userEvent.setup();
    repuestosDeLaOrden([pantalla]);
    const { dialog } = renderModal(ingresada, { estadoInicial: 'EN_DIAGNOSTICO' });

    expect(within(dialog).queryByRole('checkbox')).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('radio', { name: 'Cancelado' }));
    expect(await within(dialog).findByRole('checkbox', { name: /Pantalla/ })).toBeChecked();
  });

  it('mientras carga los repuestos no deja cancelar y lo explica', async () => {
    let liberar!: () => void;
    const puerta = new Promise<void>((resolve) => { liberar = resolve; });
    server.use(http.get(`${API}/repuestos/reparacion/:id`, async () => {
      await puerta;
      return HttpResponse.json([pantalla]);
    }));
    const { dialog } = renderModal(ingresada, { estadoInicial: 'CANCELADO' });

    expect(within(dialog).getByRole('button', { name: 'Cancelar reparación' })).toBeDisabled();
    expect(dialog).toHaveTextContent('Cargando los repuestos de la reparación…');
    liberar();
    expect(await within(dialog).findByRole('checkbox', { name: /Pantalla/ })).toBeVisible();
    expect(within(dialog).getByRole('button', { name: 'Cancelar reparación' })).toBeEnabled();
  });

  it('si no se pueden cargar avisa que todo lo del inventario vuelve y deja cancelar', async () => {
    server.use(http.get(`${API}/repuestos/reparacion/:id`, () => new HttpResponse(null, { status: 500 })));
    const { dialog } = renderModal(ingresada, { estadoInicial: 'CANCELADO' });

    expect(await within(dialog).findByText(/No pudimos cargar los repuestos/)).toBeVisible();
    expect(dialog).toHaveTextContent('vuelven al stock');
    expect(within(dialog).getByRole('button', { name: 'Cancelar reparación' })).toBeEnabled();
  });
});

describe('CambioEstadoModal — abandonar', () => {
  const reparada: Reparacion = {
    ...completado, precioEstimado: 50000, precioFinal: null, totalRepuestos: 10000, cobrado: 0,
    transicionesPermitidas: ['EN_PROCESO', 'ENTREGADO', 'ABANDONADO'],
  };
  const sinReparar: Reparacion = {
    ...completado, estado: 'LISTO_SIN_REPARAR', precioEstimado: 50000, precioFinal: null, totalRepuestos: 10000, cobrado: 0,
    transicionesPermitidas: ['ENTREGADO', 'ABANDONADO'],
  };

  it('el campo aparece sólo al elegir Abandonado', async () => {
    const user = userEvent.setup();
    const { dialog } = renderModal(reparada, { estadoInicial: 'EN_PROCESO' });

    expect(within(dialog).queryByLabelText(/Precio final/)).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('radio', { name: 'Abandonado' }));
    expect(within(dialog).getByLabelText(/Precio final/)).toBeVisible();
    await user.click(within(dialog).getByRole('radio', { name: 'En proceso' }));
    expect(within(dialog).queryByLabelText(/Precio final/)).not.toBeInTheDocument();
  });

  it('desde Completado: Precio final, precargado con el estimado y con su ayuda', () => {
    const { dialog } = renderModal(reparada, { estadoInicial: 'ABANDONADO' });

    const precio = within(dialog).getByLabelText(/Precio final/);
    expect(precio).toHaveValue('50.000');
    expect(precio).toHaveAccessibleDescription(/Lo que el cliente debe por la reparación\. Si vuelve, se lo cobrás\./);
    expect(within(dialog).queryByLabelText(/Cargo por revisión/)).not.toBeInTheDocument();
  });

  it('desde Completado: prefiere el precio final ya cargado y manda el valor como precioFinal', async () => {
    const user = userEvent.setup();
    const { dialog, onConfirm } = renderModal({ ...reparada, precioFinal: 42000 }, { estadoInicial: 'ABANDONADO' });

    expect(within(dialog).getByLabelText(/Precio final/)).toHaveValue('42.000');
    await user.click(within(dialog).getByRole('button', { name: 'Marcar como abandonada' }));
    expect(onConfirm).toHaveBeenCalledWith({ estado: 'ABANDONADO', precioFinal: 42000 });
  });

  it('desde Completado sin ningún precio: arranca vacío y no deja seguir', async () => {
    const user = userEvent.setup();
    const { dialog, onConfirm } = renderModal({ ...reparada, precioEstimado: null }, { estadoInicial: 'ABANDONADO' });

    const precio = within(dialog).getByLabelText(/Precio final/);
    expect(precio).toHaveValue('');
    await user.click(within(dialog).getByRole('button', { name: 'Marcar como abandonada' }));

    expect(await within(dialog).findByText(/Confirmá el precio final\./)).toBeVisible();
    expect(precio).toHaveAttribute('aria-invalid', 'true');
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('acepta 0 como precio final', async () => {
    const user = userEvent.setup();
    const { dialog, onConfirm } = renderModal(reparada, { estadoInicial: 'ABANDONADO' });

    const precio = within(dialog).getByLabelText(/Precio final/);
    await user.clear(precio);
    await user.type(precio, '0');
    await user.click(within(dialog).getByRole('button', { name: 'Marcar como abandonada' }));

    expect(onConfirm).toHaveBeenCalledWith({ estado: 'ABANDONADO', precioFinal: 0 });
  });

  it('desde Listo sin reparar sin cobros: Cargo por revisión en 0, sin aviso de lo cobrado', () => {
    const { dialog } = renderModal(sinReparar, { estadoInicial: 'ABANDONADO' });

    const cargo = within(dialog).getByLabelText(/Cargo por revisión/);
    expect(cargo).toHaveValue('0');
    expect(cargo).toHaveAccessibleDescription(/Lo que le cobrás al cliente por revisar el equipo\. Puede ser 0\./);
    expect(dialog).not.toHaveTextContent(/Ya cobraste/);
    expect(within(dialog).queryByLabelText(/Precio final/)).not.toBeInTheDocument();
  });

  it('desde Listo sin reparar con cobros: propone lo que falta para igualar lo cobrado y lo avisa', async () => {
    const user = userEvent.setup();
    const { dialog, onConfirm } = renderModal({ ...sinReparar, cobrado: 25000 }, { estadoInicial: 'ABANDONADO' });

    const cargo = within(dialog).getByLabelText(/Cargo por revisión/);
    expect(cargo).toHaveValue('15.000');
    expect(cargo).toHaveAccessibleDescription(/Ya cobraste \$\s?25\.000\./);
    await user.click(within(dialog).getByRole('button', { name: 'Marcar como abandonada' }));
    expect(onConfirm).toHaveBeenCalledWith({ estado: 'ABANDONADO', precioFinal: 15000 });
  });

  it('desde Listo sin reparar, vacío no se envía y pide indicar el cargo', async () => {
    const user = userEvent.setup();
    const { dialog, onConfirm } = renderModal(sinReparar, { estadoInicial: 'ABANDONADO' });

    await user.clear(within(dialog).getByLabelText(/Cargo por revisión/));
    await user.click(within(dialog).getByRole('button', { name: 'Marcar como abandonada' }));

    expect(onConfirm).not.toHaveBeenCalled();
    expect(await within(dialog).findByText(/Indicá cuánto le cobrás por la revisión/)).toBeVisible();
  });

  it('los botones dicen "Marcar como abandonada" y "Volver", y no pide confirmar saldo', async () => {
    const user = userEvent.setup();
    const { dialog, onConfirm } = renderModal(reparada, { estadoInicial: 'ABANDONADO' });

    expect(within(dialog).getByRole('button', { name: 'Volver' })).toBeVisible();
    expect(within(dialog).queryByRole('button', { name: 'Cancelar' })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Marcar como abandonada' }));
    expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
    expect(onConfirm).toHaveBeenCalledOnce();
  });
});
