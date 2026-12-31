import { beforeEach, describe, it, expect, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import type { ReactElement } from 'react';
import { server, API } from '../../../test/server';
import { renderWithProviders } from '../../../test/renderWithProviders';

vi.mock('../../../utils/toast', async (orig) => {
  const actual = await orig<typeof import('../../../utils/toast')>();
  return { ...actual, showError: vi.fn(), showSuccess: vi.fn() };
});

vi.mock('../../../api/repairPhotos', async (original) => ({
  ...await original<typeof import('../../../api/repairPhotos')>(),
  getPhotoRequirements: vi.fn(), preparePhotoAttempt: vi.fn(), uploadPhotoAttempt: vi.fn(),
}));
import { getPhotoRequirements, preparePhotoAttempt, uploadPhotoAttempt, type PhotoAttempt, type PhotoRequirements, type PrivatePhoto } from '../../../api/repairPhotos';

const perfil = vi.hoisted(() => ({ fotosHabilitadas: false }));
vi.mock('../../../api/queries/perfil.queries', async (original) => ({
  ...await original<typeof import('../../../api/queries/perfil.queries')>(),
  usePerfilQuery: () => ({ data: { fotosHabilitadas: perfil.fotosHabilitadas } }),
}));
vi.mock('../../../utils/photoCanvas', () => ({ decodePhoto: vi.fn(), encodeJpeg: vi.fn() }));
import { decodePhoto, encodeJpeg } from '../../../utils/photoCanvas';

import { ReparacionFormModal } from './ReparacionFormModal';
import { LimitePlanModal } from '../../../components/LimitePlanModal';
import { authStore } from '../../../store/auth.store';
import { showError, showSuccess } from '../../../utils/toast';
import type { Equipo, TipoEquipo } from '../../equipos';
import type { Reparacion, ReparacionCredenciales } from '../types';

const renderUI = (ui: ReactElement) => renderWithProviders(ui);

beforeEach(() => {
  authStore.getState().logout();
  perfil.fotosHabilitadas = false;
  // Al crear, el formulario lee el cupo del plan: por defecto, PRO sin tope.
  server.use(http.get(`${API}/suscripcion`, () => HttpResponse.json({
    plan: 'PRO', estado: 'ACTIVA', fechaInicio: null, fechaFinTrial: null, proximoCobro: null,
    reparacionesEsteMes: 0, limiteReparacionesMes: null,
    funciones: { inventario: true, cobros: true, empleadosMultiples: true },
  })));
  vi.mocked(showError).mockClear();
  vi.mocked(showSuccess).mockClear();
});

const adminToken = `header.${btoa(JSON.stringify({
  sid: 'test-session', auth_time: 1, iat: 1,
  role: 'ROLE_ADMIN',
  exp: Math.floor(Date.now() / 1000) + 3600,
}))}.firma`;

const completarMinimos = async (
  user: ReturnType<typeof userEvent.setup>,
  problema = 'Pantalla rota',
) => {
  await user.type(screen.getByLabelText(/^nombre/i), 'Juan');
  await user.type(screen.getByLabelText(/teléfono/i), '1155551234');
  await user.type(screen.getByLabelText(/^marca/i), 'Apple');
  await user.type(screen.getByLabelText(/^modelo/i), 'iPhone 12');
  await user.type(screen.getByLabelText(/problema/i), problema);
};

describe('ReparacionFormModal — alta rápida (modo nuevo)', () => {
  it('sugiere marca y modelo según el tipo, y envía lo elegido', async () => {
    const user = userEvent.setup();
    let body: Record<string, unknown> | undefined;
    server.use(http.post(`${API}/reparaciones/ingreso-rapido`, async ({ request }) => {
      body = await request.json() as Record<string, unknown>;
      return HttpResponse.json({ id: 50 }, { status: 201 });
    }));
    renderWithProviders(<ReparacionFormModal isOpen onClose={vi.fn()} editing={null} />);

    await user.type(screen.getByLabelText(/^nombre/i), 'Juan');
    await user.type(screen.getByLabelText(/teléfono/i), '1155551234');
    await user.selectOptions(screen.getByLabelText('Tipo de equipo'), 'CONSOLA');
    await user.type(screen.getByLabelText(/^marca/i), 'play');
    await user.click(screen.getByRole('option', { name: 'Sony' }));
    await user.type(screen.getByLabelText(/^modelo/i), 'ps4');
    await user.click(screen.getByRole('option', { name: 'PlayStation 4 Slim' }));
    await user.type(screen.getByLabelText(/problema/i), 'No enciende');
    await user.click(screen.getByRole('button', { name: /crear reparación/i }));

    await waitFor(() => expect(body).toMatchObject({
      equipoTipo: 'CONSOLA', equipoMarca: 'Sony', equipoModelo: 'PlayStation 4 Slim',
    }));
  });

  it.each<TipoEquipo>(['CELULAR', 'TABLET', 'NOTEBOOK', 'CONSOLA', 'JOYSTICK', 'TV'])(
    'envía el tipo %s en ingreso rápido sin requerir datos de acceso', async (tipo) => {
      const user = userEvent.setup();
      let body: Record<string, unknown> | undefined;
      let updates = 0;
      server.use(
        http.post(`${API}/reparaciones/ingreso-rapido`, async ({ request }) => {
          body = await request.json() as Record<string, unknown>;
          return HttpResponse.json({ clienteId: 1, equipoId: 2, clienteNuevo: true, reparacion: { id: 9 } }, { status: 201 });
        }),
        http.put(`${API}/reparaciones/9`, () => { updates += 1; return HttpResponse.json({ id: 9 }); }),
      );
      renderUI(<ReparacionFormModal isOpen onClose={vi.fn()} editing={null} />);
      await completarMinimos(user);
      await user.selectOptions(screen.getByLabelText('Tipo de equipo'), tipo);
      await user.click(screen.getByRole('button', { name: 'Crear reparación' }));
      await waitFor(() => expect(body?.equipoTipo).toBe(tipo));
      expect(body).not.toHaveProperty('pinDesbloqueo');
      expect(body).not.toHaveProperty('patronDesbloqueo');
      expect(updates).toBe(0);
    },
  );

  it('cambiar de tipo conserva acceso cargado y su ayuda se adapta sin duplicar el alta', async () => {
    const user = userEvent.setup();
    let body: Record<string, unknown> | undefined;
    server.use(
      http.post(`${API}/reparaciones/ingreso-rapido`, async ({ request }) => {
        body = await request.json() as Record<string, unknown>;
        return HttpResponse.json({ clienteId: 1, equipoId: 2, clienteNuevo: true, reparacion: { id: 9 } }, { status: 201 });
      }),
    );
    renderUI(<ReparacionFormModal isOpen onClose={vi.fn()} editing={null} />);
    await completarMinimos(user);
    await user.selectOptions(screen.getByLabelText('Tipo de equipo'), 'NOTEBOOK');
    await user.click(screen.getByText('Detalles de ingreso (opcional)', { exact: true }));
    expect(screen.getByText(/podés anotar la contraseña o el PIN de acceso/)).toBeVisible();
    await user.type(screen.getByLabelText('PIN / contraseña'), '1234');
    await user.type(screen.getByLabelText('Patrón de desbloqueo'), 'L');
    await user.selectOptions(screen.getByLabelText('Tipo de equipo'), 'MONITOR');
    expect(screen.getByText(/Habitualmente no necesita datos de acceso/)).toBeVisible();
    expect(screen.getByLabelText('PIN / contraseña')).toHaveValue('1234');
    expect(screen.getByLabelText('Patrón de desbloqueo')).toHaveValue('L');
    await user.click(screen.getByText('Detalles de ingreso (opcional)', { exact: true }));
    await user.click(screen.getByRole('button', { name: 'Crear reparación' }));
    await waitFor(() => expect(body).toMatchObject({ pinDesbloqueo: '1234', patronDesbloqueo: 'L', equipoTipo: 'MONITOR' }));
  });

  it('permanece limpio para un ADMIN cuando el técnico y la garantía están vacíos', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    server.use(
      http.get(`${API}/usuarios`, () => HttpResponse.json([])),
    );
    authStore.getState().login(adminToken, 'admin@ordenfix.test');

    const { unmount } = renderUI(<ReparacionFormModal isOpen onClose={onClose} editing={null} />);
    await screen.findByLabelText('Técnico asignado');
    await user.keyboard('{Escape}');

    expect(onClose).toHaveBeenCalledOnce();
    expect(screen.queryByRole('dialog', { name: '¿Descartar los cambios?' })).not.toBeInTheDocument();
    unmount();
    authStore.getState().logout();
  });

  it('crea cliente+equipo+reparación con el endpoint de ingreso rápido', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    let body: Record<string, unknown> | undefined;
    let equiposRequests = 0;

    server.use(
      http.get(`${API}/equipos`, () => {
        equiposRequests += 1;
        return HttpResponse.json({
          content: [],
          page: { size: 20, number: 0, totalElements: 0, totalPages: 0 },
        });
      }),
      http.post(`${API}/reparaciones/ingreso-rapido`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(
          { clienteId: 1, equipoId: 2, clienteNuevo: true, reparacion: { id: 9 } },
          { status: 201 }
        );
      })
    );

    renderUI(<ReparacionFormModal isOpen onClose={onClose} editing={null} />);

    await completarMinimos(user, '  Pantalla rota  ');
    await user.click(screen.getByRole('button', { name: /crear reparación/i }));

    await waitFor(() => expect(body).toBeDefined());
    expect(body).toMatchObject({
      clienteNombre: 'Juan',
      clienteTelefono: '1155551234',
      equipoMarca: 'Apple',
      equipoModelo: 'iPhone 12',
      equipoTipo: 'OTRO',
      descripcionProblema: 'Pantalla rota',
    });
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(equiposRequests).toBe(0);
  });

  it('si falla el alta, conserva lo escrito y el reintento vuelve a enviar todo en una sola request', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onCreated = vi.fn();
    const bodies: Record<string, unknown>[] = [];
    let puts = 0;

    server.use(
      http.post(`${API}/reparaciones/ingreso-rapido`, async ({ request }) => {
        bodies.push(await request.json() as Record<string, unknown>);
        if (bodies.length === 1) return HttpResponse.json({ message: 'Falla temporal' }, { status: 500 });
        return HttpResponse.json({ clienteId: 1, equipoId: 2, clienteNuevo: true, reparacion: { id: 9, equipoId: 2 } }, { status: 201 });
      }),
      http.put(`${API}/reparaciones/9`, () => { puts += 1; return HttpResponse.json({ id: 9 }); }),
    );

    renderUI(<ReparacionFormModal isOpen onClose={onClose} editing={null} onCreated={onCreated} />);
    await completarMinimos(user);
    fireEvent.change(screen.getByRole('textbox', { name: 'Entrega estimada' }), { target: { value: '20/08/2026' } });
    await user.click(screen.getByRole('button', { name: /crear reparación/i }));

    await waitFor(() => expect(showError).toHaveBeenCalled());
    expect(bodies).toHaveLength(1);
    expect(onClose).not.toHaveBeenCalled();
    expect(onCreated).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/problema/i)).toHaveValue('Pantalla rota');
    expect(screen.getByRole('textbox', { name: 'Entrega estimada' })).toHaveValue('20/08/2026');
    expect(screen.getByRole('button', { name: 'Crear reparación' })).toBeEnabled();

    await user.click(screen.getByRole('button', { name: 'Crear reparación' }));

    await waitFor(() => expect(onCreated).toHaveBeenCalledWith(9));
    expect(bodies).toHaveLength(2);
    expect(bodies[1]).toEqual(bodies[0]);
    expect(bodies[1]).toMatchObject({ fechaEstimadaEntrega: '2026-08-20' });
    expect(puts).toBe(0);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(showSuccess).toHaveBeenCalledWith('Reparación y cliente creados');
  });

  it('manda todos los detalles de la orden en el mismo request, sin un segundo PUT', async () => {
    const user = userEvent.setup();
    let body: Record<string, unknown> | undefined;
    let puts = 0;
    server.use(
      http.post(`${API}/reparaciones/ingreso-rapido`, async ({ request }) => {
        body = await request.json() as Record<string, unknown>;
        return HttpResponse.json({ clienteId: 1, equipoId: 2, clienteNuevo: true, reparacion: { id: 9, equipoId: 2 } }, { status: 201 });
      }),
      http.put(`${API}/reparaciones/9`, () => { puts += 1; return HttpResponse.json({ id: 9 }); }),
    );
    renderUI(<ReparacionFormModal isOpen onClose={vi.fn()} editing={null} />);
    await completarMinimos(user);
    await user.selectOptions(screen.getByLabelText('Estado'), 'EN_PROCESO');
    fireEvent.change(screen.getByRole('textbox', { name: 'Fecha de ingreso' }), { target: { value: '15/01/2026' } });
    await user.click(screen.getByText('Detalles de ingreso (opcional)', { exact: true }));
    await user.type(screen.getByLabelText('Accesorios que deja'), 'Cargador');
    await user.click(screen.getByLabelText('Mojado / cayó al agua'));
    await user.selectOptions(screen.getByLabelText('Cuenta vinculada'), 'GOOGLE');
    await user.click(screen.getByLabelText(/el cliente conoce las credenciales/i));
    await user.type(screen.getByLabelText('Garantía (días)'), '30');
    await user.click(screen.getByRole('button', { name: 'Crear reparación' }));

    await waitFor(() => expect(body).toBeDefined());
    expect(body).toMatchObject({
      estado: 'EN_PROCESO',
      fechaIngreso: '2026-01-15',
      accesorios: 'Cargador',
      mojado: true,
      tieneCuentaVinculada: 'GOOGLE',
      clienteConoceCredenciales: true,
      garantiaDias: 30,
    });
    expect(puts).toBe(0);
  });

  it('ofrece sólo los tres estados de arranque, cada uno con su descripción', async () => {
    const user = userEvent.setup();
    renderUI(<ReparacionFormModal isOpen onClose={vi.fn()} editing={null} />);

    const estado = screen.getByLabelText('Estado');
    expect(within(estado).getAllByRole('option').map((option) => option.textContent))
      .toEqual(['Ingresado', 'En diagnóstico', 'En proceso']);
    expect(estado).toHaveAccessibleDescription('Llegó al taller y todavía no se revisó.');
    await user.selectOptions(estado, 'EN_PROCESO');
    expect(estado).toHaveAccessibleDescription('Se está reparando.');
    expect(screen.queryByLabelText('Precio final')).not.toBeInTheDocument();
  });

  it('avisa por nombre cuando la orden se sumó a un cliente que ya existía', async () => {
    const user = userEvent.setup();
    server.use(
      http.post(`${API}/reparaciones/ingreso-rapido`, () => HttpResponse.json({
        clienteId: 1, equipoId: 2, clienteNuevo: false,
        reparacion: { id: 9, equipoId: 2, clienteNombre: 'María', clienteApellido: 'Gómez' },
      }, { status: 201 })),
    );
    renderUI(<ReparacionFormModal isOpen onClose={vi.fn()} editing={null} />);
    await completarMinimos(user);
    await user.click(screen.getByRole('button', { name: 'Crear reparación' }));

    await waitFor(() => expect(showSuccess).toHaveBeenCalledWith(
      'Reparación creada. Se agregó al cliente que ya tenías con ese teléfono: María Gómez.',
    ));
  });

  it('rechaza un teléfono inválido con un mensaje útil y no envía nada', async () => {
    const user = userEvent.setup();
    let posts = 0;
    server.use(http.post(`${API}/reparaciones/ingreso-rapido`, () => { posts += 1; return HttpResponse.json({}, { status: 201 }); }));
    renderUI(<ReparacionFormModal isOpen onClose={vi.fn()} editing={null} />);
    await completarMinimos(user);
    const telefono = screen.getByLabelText(/teléfono/i);
    await user.clear(telefono);
    await user.type(telefono, '123');
    await user.click(screen.getByRole('button', { name: 'Crear reparación' }));

    expect(await screen.findByText('Ingresá un teléfono válido, por ejemplo 11 5555-0000')).toBeVisible();
    expect(telefono).toHaveAttribute('aria-invalid', 'true');
    expect(posts).toBe(0);
  });

  it('la garantía arranca vacía', () => {
    renderUI(<ReparacionFormModal isOpen onClose={vi.fn()} editing={null} />);
    expect(screen.getByLabelText('Garantía (días)')).toHaveValue('');
  });

  it('pide sacar los emojis de cada texto, también de los detalles plegados, y no envía nada', async () => {
    const user = userEvent.setup();
    let posts = 0;
    server.use(http.post(`${API}/reparaciones/ingreso-rapido`, () => { posts += 1; return HttpResponse.json({}, { status: 201 }); }));
    renderUI(<ReparacionFormModal isOpen onClose={vi.fn()} editing={null} />);
    await completarMinimos(user);
    await user.type(screen.getByLabelText(/^nombre/i), ' 🔧');
    const observaciones = screen.getByLabelText('Observaciones internas');
    await user.type(observaciones, 'Ojo 👀');
    observaciones.closest('details')!.open = false;
    await user.click(screen.getByRole('button', { name: 'Crear reparación' }));

    expect(await screen.findAllByText('Acá va solo texto: sacá los emojis.')).toHaveLength(2);
    expect(observaciones.closest('details')).toHaveAttribute('open');
    expect(posts).toBe(0);
  });

  it('marca cada campo que el backend rechazó (VALIDACION_FALLIDA) y conserva el resto', async () => {
    const user = userEvent.setup();
    server.use(
      http.post(`${API}/reparaciones/ingreso-rapido`, () => HttpResponse.json({
        status: 400, code: 'VALIDACION_FALLIDA', message: 'Datos inválidos',
        details: { campos: { clienteTelefono: 'debe tener al menos 6 dígitos', equipoMarca: 'no puede superar 60 caracteres' } },
      }, { status: 400 })),
    );
    renderUI(<ReparacionFormModal isOpen onClose={vi.fn()} editing={null} />);
    await completarMinimos(user);
    await user.click(screen.getByRole('button', { name: 'Crear reparación' }));

    expect(await screen.findByText('debe tener al menos 6 dígitos')).toBeVisible();
    expect(screen.getByText('no puede superar 60 caracteres')).toBeVisible();
    expect(screen.getByLabelText(/teléfono/i)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText(/^marca/i)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText(/^nombre/i)).toHaveValue('Juan');
    expect(showError).toHaveBeenCalledWith('Revisá los campos marcados e intentá de nuevo.');
  });

  it('si el backend rechaza un campo que esta pantalla no muestra, lo dice en un aviso general', async () => {
    const user = userEvent.setup();
    server.use(
      http.post(`${API}/reparaciones/ingreso-rapido`, () => HttpResponse.json({
        status: 400, code: 'VALIDACION_FALLIDA', message: 'Datos inválidos',
        details: { campos: { tecnicoId: 'el técnico no existe', clienteTelefono: 'debe tener al menos 6 dígitos' } },
      }, { status: 400 })),
    );
    renderUI(<ReparacionFormModal isOpen onClose={vi.fn()} editing={null} />);
    await completarMinimos(user);
    await user.click(screen.getByRole('button', { name: 'Crear reparación' }));

    expect(await screen.findByText('el técnico no existe')).toBeVisible();
    expect(screen.getByText('debe tener al menos 6 dígitos')).toBeVisible();
  });

  it.each([
    { label: 'Fecha de ingreso', field: 'fechaIngreso', invalid: '31/02/2028' },
    { label: 'Entrega estimada', field: 'fechaEstimadaEntrega', invalid: '15/0' },
  ])('impide crear con $label inválida y envía ISO al corregirla', async ({ label, field, invalid }) => {
    const user = userEvent.setup();
    let postCount = 0;
    let body: Record<string, unknown> | undefined;
    server.use(
      http.post(`${API}/reparaciones/ingreso-rapido`, async ({ request }) => {
        postCount++;
        body = await request.json() as Record<string, unknown>;
        return HttpResponse.json({ clienteId: 1, equipoId: 2, clienteNuevo: true, reparacion: { id: 9, equipoId: 2 } }, { status: 201 });
      }),
    );
    renderUI(<ReparacionFormModal isOpen onClose={vi.fn()} editing={null} />);
    await completarMinimos(user);
    const input = screen.getByRole('textbox', { name: label });
    fireEvent.change(input, { target: { value: invalid } });
    fireEvent.blur(input);
    await user.click(screen.getByRole('button', { name: /crear reparación/i }));

    await waitFor(() => expect(input).toHaveAttribute('aria-invalid', 'true'));
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(postCount).toBe(0);
    expect(input).toHaveValue(invalid);
    fireEvent.change(input, { target: { value: '29/02/2028' } });
    await user.click(screen.getByRole('button', { name: /crear reparación/i }));

    await waitFor(() => expect(body).toBeDefined());
    expect(postCount).toBe(1);
    expect(body).toMatchObject({ [field]: '2028-02-29' });
  });

  it('valida los campos mínimos antes de enviar', async () => {
    const user = userEvent.setup();
    let llamado = false;
    server.use(
      http.post(`${API}/reparaciones/ingreso-rapido`, () => {
        llamado = true;
        return HttpResponse.json({}, { status: 201 });
      })
    );

    renderUI(<ReparacionFormModal isOpen onClose={vi.fn()} editing={null} />);
    await user.click(screen.getByRole('button', { name: /crear reparación/i }));

    expect(await screen.findByText(/nombre requerido/i)).toBeInTheDocument();
    expect(llamado).toBe(false);
  });

  it('protege un cambio de modo y conserva la selección al seguir editando', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    renderUI(<ReparacionFormModal isOpen onClose={onClose} editing={null} />);

    const modoExistente = screen.getByRole('button', { name: /elegir equipo existente/i });
    await user.click(modoExistente);
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(await screen.findByRole('dialog', { name: '¿Descartar los cambios?' })).toBeVisible();
    expect(onClose).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: /seguir editando/i }));

    expect(modoExistente).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    await user.click(screen.getByRole('button', { name: /descartar cambios/i }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('limpia la confirmación de credenciales y vuelve al baseline al quitar la cuenta', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderUI(<ReparacionFormModal isOpen onClose={onClose} editing={null} />);

    await user.click(screen.getByText('Detalles de ingreso (opcional)', { exact: true }));
    const cuenta = screen.getByLabelText('Cuenta vinculada');
    await user.selectOptions(cuenta, 'ICLOUD');
    await user.click(screen.getByLabelText(/el cliente conoce las credenciales/i));
    expect(screen.getByLabelText(/el cliente conoce las credenciales/i)).toBeChecked();

    await user.selectOptions(cuenta, 'NINGUNA');
    expect(screen.queryByLabelText(/el cliente conoce las credenciales/i)).not.toBeInTheDocument();
    await user.selectOptions(cuenta, 'ICLOUD');
    expect(screen.getByLabelText(/el cliente conoce las credenciales/i)).not.toBeChecked();
    await user.selectOptions(cuenta, 'NINGUNA');
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(onClose).toHaveBeenCalledOnce();
    expect(screen.queryByRole('dialog', { name: '¿Descartar los cambios?' })).not.toBeInTheDocument();
  });

  it('reabre los detalles y enfoca una garantía inválida antes de enviar', async () => {
    const user = userEvent.setup();
    renderUI(<ReparacionFormModal isOpen onClose={vi.fn()} editing={null} />);
    await completarMinimos(user);

    const summary = screen.getByText('Detalles de ingreso (opcional)', { exact: true });
    await user.click(summary);
    const details = summary.closest('details');
    const garantia = screen.getByLabelText(/garantía \(días\)/i);
    await user.clear(garantia);
    await user.type(garantia, '0');
    await user.click(summary);
    expect(details).not.toHaveAttribute('open');

    await user.click(screen.getByRole('button', { name: /crear reparación/i }));

    expect(details).toHaveAttribute('open');
    expect(await screen.findByText('Mín. 1')).toBeVisible();
    await waitFor(() => expect(garantia).toHaveFocus());
  });
});

describe('ReparacionFormModal — equipo existente', () => {
  it.each([false, true])('crea la reparación con equipo existente y asignación activa: %s', async (assign) => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    if (assign) authStore.getState().login(adminToken, 'admin@ordenfix.test');
    let body: Record<string, unknown> | undefined;
    const requestedPages: number[] = [];

    const equipo: Equipo = {
      tipo: 'CELULAR',
      id: 5,
      marca: 'Samsung',
      modelo: 'A52',
      imei: '359999',
      color: null,
      descripcion: null,
      clienteId: 1,
      clienteNombre: 'Ana',
      clienteApellido: 'Gómez',
    };

    server.use(
      http.get(`${API}/usuarios`, () => HttpResponse.json([
        { id: 8, username: 'Active technician', email: 'active@test.com', role: 'USER', active: true },
      ])),
      http.get(`${API}/equipos`, ({ request }) => {
        const url = new URL(request.url);
        const page = Number(url.searchParams.get('page'));
        requestedPages.push(page);
        expect(url.searchParams.get('size')).toBe('20');
        expect(url.searchParams.get('sort')).toBe('id,desc');
        return HttpResponse.json({
          content: page === 1 ? [equipo] : [],
          page: { size: 20, number: page, totalElements: 21, totalPages: 2 },
        });
      }),
      http.post(`${API}/reparaciones`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ id: 10, ...body }, { status: 201 });
      })
    );

    renderUI(<ReparacionFormModal isOpen onClose={onClose} editing={null} />);

    await user.click(screen.getByRole('button', { name: /elegir equipo existente/i }));
    expect(requestedPages).toEqual([]);
    await user.click(screen.getByLabelText(/^equipo/i));
    await user.click(await screen.findByRole('button', { name: /cargar más/i }));
    await user.click(await screen.findByRole('option', { name: /samsung a52/i }));
    await user.type(screen.getByLabelText(/problema/i), 'No enciende');
    if (assign) {
      await screen.findByRole('option', { name: 'Active technician', hidden: true });
      await user.selectOptions(screen.getByLabelText('Técnico asignado'), '8');
    }
    await user.click(screen.getByRole('button', { name: /crear reparación/i }));

    await waitFor(() => expect(body).toBeDefined());
    expect(requestedPages).toEqual([0, 1]);
    expect(body).toMatchObject({ equipoId: 5, descripcionProblema: 'No enciende' });
    if (assign) expect(body).toHaveProperty('tecnicoId', 8);
    else expect(body).not.toHaveProperty('tecnicoId');
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });
});

const reparacionEnEdicion: Reparacion = {
  id: 15,
  equipoId: 5,
  equipoMarca: 'Samsung',
  equipoModelo: 'A52',
  descripcionProblema: 'No enciende',
  estado: 'EN_PROCESO',
  precioEstimado: null,
  precioFinal: null,
  fechaIngreso: '2026-08-20',
  fechaEstimadaEntrega: null,
  fechaEntrega: null,
};

describe('ReparacionFormModal — technician assignment policy', () => {
  const assigned = { ...reparacionEnEdicion, tecnicoId: 7, tecnicoNombre: 'Previous technician' };
  const users = [
    { id: 7, username: 'Previous technician', email: 'previous@test.com', role: 'USER', active: false },
    { id: 8, username: 'Active technician', email: 'active@test.com', role: 'USER', active: true },
    { id: 9, username: 'Inactive technician', email: 'inactive@test.com', role: 'USER', active: false },
  ];

  const setupUpdate = () => {
    const requests: Record<string, unknown>[] = [];
    server.use(http.put(`${API}/reparaciones/15`, async ({ request }) => {
      const body = await request.json() as Record<string, unknown>;
      requests.push(body);
      return HttpResponse.json({ ...assigned, ...body });
    }));
    return requests;
  };

  beforeEach(() => {
    server.use(http.get(`${API}/usuarios`, () => HttpResponse.json(users)));
  });

  it('never resubmits a hidden assignment for USER', async () => {
    const user = userEvent.setup();
    const requests = setupUpdate();
    const userToken = `header.${btoa(JSON.stringify({ sid: 'test-session', auth_time: 1, iat: 1, role: 'ROLE_USER', exp: Math.floor(Date.now() / 1000) + 3600 }))}.firma`;
    authStore.getState().login(userToken, 'employee@ordenfix.test');
    renderUI(<ReparacionFormModal isOpen onClose={vi.fn()} editing={assigned} />);
    expect(screen.queryByLabelText('Técnico asignado')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(requests).toHaveLength(1));
    expect(requests[0]).not.toHaveProperty('tecnicoId');
  });

  it.each(['unchanged', 'replace', 'remove'] as const)('ADMIN sends only the intended %s assignment change', async (action) => {
    const user = userEvent.setup();
    const requests = setupUpdate();
    authStore.getState().login(adminToken, 'admin@ordenfix.test');
    renderUI(<ReparacionFormModal isOpen onClose={vi.fn()} editing={assigned} />);
    const selector = screen.getByLabelText('Técnico asignado');
    await screen.findByRole('option', { name: 'Active technician', hidden: true });
    expect(selector).toHaveValue('7');
    expect(screen.getByRole('option', { name: /Previous technician.*inactivo/i, hidden: true })).toBeDisabled();
    expect(screen.queryByRole('option', { name: 'Inactive technician', hidden: true })).not.toBeInTheDocument();
    if (action !== 'unchanged') await user.selectOptions(selector, action === 'replace' ? '8' : '');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(requests).toHaveLength(1));
    if (action === 'unchanged') expect(requests[0]).not.toHaveProperty('tecnicoId');
    else expect(requests[0]).toHaveProperty('tecnicoId', action === 'replace' ? 8 : null);
  });

  it.each(['loading', 'error'] as const)('preserves historical assignment while users are %s', async (state) => {
    const user = userEvent.setup();
    const requests = setupUpdate();
    let release!: () => void;
    const pending = new Promise<void>((resolve) => { release = resolve; });
    server.use(http.get(`${API}/usuarios`, async () => {
      if (state === 'loading') await pending;
      return HttpResponse.json({}, { status: 503 });
    }));
    authStore.getState().login(adminToken, 'admin@ordenfix.test');
    const { unmount } = renderUI(<ReparacionFormModal isOpen onClose={vi.fn()} editing={assigned} />);
    try {
      const selector = screen.getByLabelText('Técnico asignado');
      if (state === 'error') await screen.findByText('No se pudo cargar la lista de técnicos. La asignación actual se conserva.');
      expect(selector).toBeDisabled();
      expect(selector).toHaveValue('7');
      expect(screen.getByRole('option', { name: /Previous technician/, hidden: true })).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
      await waitFor(() => expect(requests).toHaveLength(1));
      expect(requests[0]).not.toHaveProperty('tecnicoId');
    } finally {
      unmount();
      release();
    }
  });

  it.each([true, false])('quick creation sends the assignment in the same request when assigned: %s', async (assign) => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    let body: Record<string, unknown> | undefined;
    server.use(
      http.post(`${API}/reparaciones/ingreso-rapido`, async ({ request }) => {
        body = await request.json() as Record<string, unknown>;
        return HttpResponse.json({ clienteId: 1, equipoId: 2, clienteNuevo: true, reparacion: { id: 9, equipoId: 2 } }, { status: 201 });
      }),
    );
    authStore.getState().login(adminToken, 'admin@ordenfix.test');
    renderUI(<ReparacionFormModal isOpen onClose={onClose} editing={null} />);
    await completarMinimos(user);
    const selector = screen.getByLabelText('Técnico asignado');
    await screen.findByRole('option', { name: 'Active technician', hidden: true });
    expect(within(selector).queryByRole('option', { name: /Previous|Inactive/, hidden: true })).not.toBeInTheDocument();
    if (assign) await user.selectOptions(selector, '8');
    await user.click(screen.getByRole('button', { name: 'Crear reparación' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    if (assign) expect(body).toHaveProperty('tecnicoId', 8);
    else expect(body).not.toHaveProperty('tecnicoId');
  });
});

const credencialesGuardadas: ReparacionCredenciales = {
  patronDesbloqueo: 'L invertida',
  pinDesbloqueo: '1234',
};

describe('ReparacionFormModal — fechas de calendario', () => {
  it('presenta ISO en formato local y conserva fechas independientes al editar', async () => {
    const user = userEvent.setup();
    let body: Record<string, unknown> | undefined;
    server.use(http.put(`${API}/reparaciones/15`, async ({ request }) => {
      body = await request.json() as Record<string, unknown>;
      return HttpResponse.json({ ...reparacionEnEdicion, ...body });
    }));
    renderUI(<ReparacionFormModal isOpen onClose={vi.fn()} editing={reparacionEnEdicion} />);
    const ingreso = screen.getByRole('textbox', { name: 'Fecha de ingreso' });
    const estimada = screen.getByRole('textbox', { name: 'Entrega estimada' });
    expect(ingreso).toHaveValue('20/08/2026');
    expect(estimada).toHaveValue('');
    fireEvent.change(estimada, { target: { value: '18/08/2026' } });
    await user.click(screen.getByRole('button', { name: /guardar cambios/i }));

    await waitFor(() => expect(body).toBeDefined());
    expect(body).toMatchObject({ fechaIngreso: '2026-08-20', fechaEstimadaEntrega: '2026-08-18' });
  });

  it('mantiene opcionales las fechas vacías sin enviar textos locales', async () => {
    const user = userEvent.setup();
    let body: Record<string, unknown> | undefined;
    server.use(http.put(`${API}/reparaciones/15`, async ({ request }) => {
      body = await request.json() as Record<string, unknown>;
      return HttpResponse.json({ ...reparacionEnEdicion, ...body });
    }));
    renderUI(<ReparacionFormModal isOpen onClose={vi.fn()} editing={reparacionEnEdicion} />);
    fireEvent.change(screen.getByRole('textbox', { name: 'Fecha de ingreso' }), { target: { value: '' } });
    await user.click(screen.getByRole('button', { name: /guardar cambios/i }));

    await waitFor(() => expect(body).toBeDefined());
    expect(body).not.toHaveProperty('fechaIngreso');
    expect(body).not.toHaveProperty('fechaEstimadaEntrega');
  });
});

describe('ReparacionFormModal — edición segura de credenciales', () => {
  it.each<TipoEquipo>(['TABLET', 'NOTEBOOK', 'CONSOLA', 'JOYSTICK', 'MONITOR', 'TV'])(
    'mantiene visibles y conserva las credenciales existentes en %s', async (equipoTipo) => {
      const user = userEvent.setup();
      let body: Record<string, unknown> | undefined;
      server.use(http.put(`${API}/reparaciones/15`, async ({ request }) => {
        body = await request.json() as Record<string, unknown>;
        return HttpResponse.json({ ...reparacionEnEdicion, equipoTipo, ...body });
      }));
      renderUI(<ReparacionFormModal isOpen onClose={vi.fn()} editing={{ ...reparacionEnEdicion, equipoTipo }} credenciales={credencialesGuardadas} />);
      await user.click(screen.getByText('Detalles de ingreso (opcional)', { exact: true }));
      expect(screen.getByLabelText('Patrón de desbloqueo')).toBeVisible();
      expect(screen.getByLabelText('Patrón de desbloqueo')).toHaveValue('L invertida');
      expect(screen.getByLabelText('PIN / contraseña')).toBeVisible();
      expect(screen.getByLabelText('PIN / contraseña')).toHaveValue('1234');
      await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
      await waitFor(() => expect(body).toBeDefined());
      expect(body).not.toHaveProperty('patronDesbloqueo');
      expect(body).not.toHaveProperty('pinDesbloqueo');
      expect(body).not.toHaveProperty('equipoTipo');
    },
  );

  it('normaliza credenciales conocidas a false cuando la cuenta pasa a NINGUNA', async () => {
    const user = userEvent.setup();
    let body: Record<string, unknown> | undefined;
    server.use(
      http.put(`${API}/reparaciones/15`, async ({ request }) => {
        body = await request.json() as Record<string, unknown>;
        return HttpResponse.json({ ...reparacionEnEdicion, ...body });
      }),
    );

    renderUI(
      <ReparacionFormModal
        isOpen
        onClose={vi.fn()}
        editing={{
          ...reparacionEnEdicion,
          tieneCuentaVinculada: 'ICLOUD',
          clienteConoceCredenciales: true,
        }}
      />,
    );

    await user.click(screen.getByText('Detalles de ingreso (opcional)', { exact: true }));
    expect(screen.getByLabelText(/el cliente conoce las credenciales/i)).toBeChecked();
    await user.selectOptions(screen.getByLabelText('Cuenta vinculada'), 'NINGUNA');
    await user.click(screen.getByRole('button', { name: /guardar cambios/i }));

    await waitFor(() => expect(body).toBeDefined());
    expect(body).toMatchObject({
      tieneCuentaVinculada: 'NINGUNA',
      clienteConoceCredenciales: false,
    });
  });

  it('omite PIN/patrón sin cambios para conservarlos en el backend', async () => {
    const user = userEvent.setup();
    let body: Record<string, unknown> | undefined;
    let equiposRequests = 0;
    server.use(
      http.get(`${API}/equipos`, () => {
        equiposRequests += 1;
        return HttpResponse.json({
          content: [],
          page: { size: 20, number: 0, totalElements: 0, totalPages: 0 },
        });
      }),
      http.put(`${API}/reparaciones/15`, async ({ request }) => {
        body = await request.json() as Record<string, unknown>;
        return HttpResponse.json({ ...reparacionEnEdicion, ...body });
      }),
    );

    renderUI(
      <ReparacionFormModal
        isOpen
        onClose={vi.fn()}
        editing={reparacionEnEdicion}
        credenciales={credencialesGuardadas}
      />,
    );
    const equipo = screen.getByLabelText(/^equipo/i);
    expect(equipo).toBeDisabled();
    expect(equipo).toHaveTextContent('Samsung A52');
    await user.click(screen.getByRole('button', { name: /guardar cambios/i }));

    await waitFor(() => expect(body).toBeDefined());
    expect(body).not.toHaveProperty('pinDesbloqueo');
    expect(body).not.toHaveProperty('patronDesbloqueo');
    expect(equiposRequests).toBe(0);
  });

  it('manda string vacío cuando el técnico borra una credencial', async () => {
    const user = userEvent.setup();
    let body: Record<string, unknown> | undefined;
    server.use(
      http.put(`${API}/reparaciones/15`, async ({ request }) => {
        body = await request.json() as Record<string, unknown>;
        return HttpResponse.json({ ...reparacionEnEdicion, ...body });
      }),
    );

    renderUI(
      <ReparacionFormModal
        isOpen
        onClose={vi.fn()}
        editing={reparacionEnEdicion}
        credenciales={credencialesGuardadas}
      />,
    );
    await user.click(screen.getByText('Detalles de ingreso (opcional)', { exact: true }));
    await user.clear(screen.getByLabelText(/pin \/ contraseña/i));
    await user.click(screen.getByRole('button', { name: /guardar cambios/i }));

    await waitFor(() => expect(body).toBeDefined());
    expect(body?.pinDesbloqueo).toBe('');
    expect(body).not.toHaveProperty('patronDesbloqueo');
  });

  it('el formulario de edición no ofrece Entregado ni Abandonado: se cierra desde "Cambiar estado"', async () => {
    renderUI(
      <ReparacionFormModal
        isOpen
        onClose={vi.fn()}
        editing={{ ...reparacionEnEdicion, estado: 'COMPLETADO', transicionesPermitidas: ['EN_PROCESO', 'ENTREGADO', 'ABANDONADO'] }}
        credenciales={credencialesGuardadas}
      />,
    );

    const valores = within(screen.getByLabelText(/^estado$/i)).getAllByRole('option').map((o) => (o as HTMLOptionElement).value);
    expect(valores).toEqual(['COMPLETADO', 'EN_PROCESO']);
  });
});

describe('ReparacionFormModal — cancelar', () => {
  it('el formulario de edición no ofrece Cancelado: se cancela desde "Cambiar estado", que pide el cargo por revisión', () => {
    renderUI(
      <ReparacionFormModal
        isOpen
        onClose={vi.fn()}
        editing={{ ...reparacionEnEdicion, estado: 'INGRESADO', transicionesPermitidas: ['EN_DIAGNOSTICO', 'CANCELADO'] }}
        credenciales={credencialesGuardadas}
      />,
    );

    const valores = within(screen.getByLabelText(/^estado$/i)).getAllByRole('option').map((o) => (o as HTMLOptionElement).value);
    expect(valores).toEqual(['INGRESADO', 'EN_DIAGNOSTICO']);
  });
});

describe('ReparacionFormModal — fotos sobre una orden confirmada', () => {
  const requirementId = '00000000-0000-4000-8000-000000000001';
  const requirements: PhotoRequirements = {
    atestacionTexto: 'Confirmo que el cliente autorizó registrar fotos de su equipo.',
    limites: { maxBytes: 8_000_000, mimeTypes: ['image/jpeg', 'image/png'], maxFotos: 100 },
  };
  beforeEach(() => {
    perfil.fotosHabilitadas = true;
    URL.createObjectURL = vi.fn(() => 'blob:local-photo');
    URL.revokeObjectURL = vi.fn();
    vi.mocked(getPhotoRequirements).mockReset().mockResolvedValue(requirements);
    vi.mocked(decodePhoto).mockReset().mockResolvedValue({ width: 10, height: 10, source: {} as CanvasImageSource, close: () => undefined });
    vi.mocked(encodeJpeg).mockReset().mockResolvedValue(new Blob(['jpeg'], { type: 'image/jpeg' }));
    vi.mocked(preparePhotoAttempt).mockReset();
    vi.mocked(uploadPhotoAttempt).mockReset();
  });

  it.each(['nuevo', 'existente'] as const)('en modo %s las fotos se guardan detrás: se sigue a la reparación sin esperar', async (mode) => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onCreated = vi.fn();
    const selectedFile = new File(['photo'], 'local.jpg', { type: 'image/jpeg' });
    const retainedAttempt: PhotoAttempt = { key: requirementId, file: selectedFile, payload: {
      nombre: 'local.jpg', mimeType: 'image/jpeg', bytes: 5, sha256: 'd'.repeat(64), momento: 'INGRESO',
      atestacion: { confirmada: true },
    } };
    const savedPhoto: PrivatePhoto = { id: requirementId, momento: 'INGRESO', mimeType: 'image/jpeg',
      bytes: 5, sha256: 'd'.repeat(64), createdAt: '2026-09-09T00:01:00Z' };
    vi.mocked(preparePhotoAttempt).mockResolvedValue(retainedAttempt);
    let finish: (value: PrivatePhoto) => void = () => undefined;
    vi.mocked(uploadPhotoAttempt).mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
    let creations = 0;
    let updates = 0;
    const bodies: object[] = [];
    server.use(
      http.get(`${API}/equipos`, () => HttpResponse.json({ content: [{ id: 5, marca: 'Samsung', modelo: 'A52', clienteId: 1 }],
        page: { size: 20, number: 0, totalElements: 1, totalPages: 1 } })),
      http.post(`${API}/reparaciones/ingreso-rapido`, async ({ request }) => {
        creations++; bodies.push(await request.json() as object);
        return HttpResponse.json({ clienteId: 1, equipoId: 5, clienteNuevo: true, reparacion: { id: 9, equipoId: 5 } }, { status: 201 });
      }),
      http.post(`${API}/reparaciones`, async ({ request }) => {
        creations++; bodies.push(await request.json() as object);
        return HttpResponse.json({ id: 9, equipoId: 5 }, { status: 201 });
      }),
      http.put(`${API}/reparaciones/9`, () => { updates++; return HttpResponse.json({ id: 9 }); }),
    );
    const { container } = renderUI(<ReparacionFormModal isOpen editing={null} onClose={onClose} onCreated={onCreated} />);
    if (mode === 'nuevo') await completarMinimos(user);
    else {
      await user.click(screen.getByRole('button', { name: /elegir equipo existente/i }));
      await user.click(screen.getByLabelText(/^equipo/i));
      await user.click(await screen.findByRole('option', { name: /Samsung A52/i }));
      await user.type(screen.getByLabelText(/problema/i), 'No carga');
    }
    fireEvent.change(container.querySelector('#fotosIngreso')!, { target: { files: [selectedFile] } });
    expect(getPhotoRequirements).not.toHaveBeenCalled();
    expect(preparePhotoAttempt).not.toHaveBeenCalled();
    await screen.findByAltText('Foto local 1');
    await user.click(await screen.findByRole('button', { name: 'Crear reparación' }));
    await screen.findByRole('heading', { name: 'Fotos de la reparación guardada' });
    expect(creations).toBe(1);
    expect(updates).toBe(0);
    expect(bodies[0]).not.toHaveProperty('fotos');
    expect(onClose).not.toHaveBeenCalled();
    expect(getPhotoRequirements).toHaveBeenCalledWith(9, expect.any(AbortSignal));
    expect(uploadPhotoAttempt).not.toHaveBeenCalled();
    await user.click(await screen.findByRole('checkbox', { name: /Confirmo que el cliente autorizó registrar fotos/ }));
    await user.click(screen.getByRole('button', { name: 'Confirmar y guardar fotos' }));
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(onCreated).toHaveBeenCalledWith(9);
    expect(creations).toBe(1);
    expect(updates).toBe(0);
    expect(vi.mocked(uploadPhotoAttempt).mock.calls.map(([id, attempt]) => [id, attempt])).toEqual([[9, retainedAttempt]]);
    await act(async () => finish(savedPhoto));
    expect(showSuccess).toHaveBeenCalledWith('Fotos guardadas');
    expect(preparePhotoAttempt).toHaveBeenCalledOnce();
  });

  it('al crear, las fotos de llegada van después del problema, fuera de los detalles plegados', () => {
    renderUI(<ReparacionFormModal isOpen editing={null} onClose={vi.fn()} />);
    const campo = screen.getByRole('group', { name: 'Fotos de cómo llegó (opcional)' });
    expect(campo).toBeVisible();
    expect(campo.closest('details')).toBeNull();
    expect(screen.getByLabelText(/problema/i).compareDocumentPosition(campo)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(within(campo).getByRole('button', { name: 'Agregar fotos' })).toBeEnabled();
    expect(screen.queryByText(/post-reparación/i)).not.toBeInTheDocument();
  });

  it('al editar no hay campos de fotos: se manejan desde la reparación', () => {
    renderUI(<ReparacionFormModal isOpen editing={reparacionEnEdicion} onClose={vi.fn()} />);
    expect(document.querySelector('input[type="file"]')).toBeNull();
    expect(screen.queryByText(/foto/i)).not.toBeInTheDocument();
  });

  it('sin fotos habilitadas el alta no menciona fotos', () => {
    perfil.fotosHabilitadas = false;
    renderUI(<ReparacionFormModal isOpen editing={null} onClose={vi.fn()} />);
    expect(document.querySelector('input[type="file"]')).toBeNull();
    expect(screen.queryByText(/foto/i)).not.toBeInTheDocument();
  });

  it('mientras prepara una foto no deja crear y lo dice en el botón', () => {
    vi.mocked(encodeJpeg).mockImplementation(() => new Promise(() => undefined));
    const { container } = renderUI(<ReparacionFormModal isOpen editing={null} onClose={vi.fn()} />);
    fireEvent.change(container.querySelector('#fotosIngreso')!, { target: { files: [new File(['a'], 'a.jpg', { type: 'image/jpeg' })] } });
    expect(screen.getByRole('button', { name: 'Preparando foto…' })).toBeDisabled();
  });

  it('editar una orden con referencias legacy conserva su lectura sin reenviar URLs', async () => {
    const user = userEvent.setup();
    let body: Record<string, unknown> | undefined;
    server.use(http.put(`${API}/reparaciones/15`, async ({ request }) => {
      body = await request.json() as Record<string, unknown>;
      return HttpResponse.json({ ...reparacionEnEdicion, ...body });
    }));
    renderUI(<ReparacionFormModal isOpen editing={{ ...reparacionEnEdicion, fotos: [{ url: 'https://legacy.test/a.jpg', momento: 'INGRESO' }] }} onClose={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(body).toBeDefined());
    expect(body).not.toHaveProperty('fotos');
    expect(JSON.stringify(body)).not.toContain('legacy.test');
    expect(getPhotoRequirements).not.toHaveBeenCalled();
  });
});

describe('ReparacionFormModal — no pierde lo escrito', () => {
  it('conserva todo después del aviso de límite del plan ("Ahora no")', async () => {
    const user = userEvent.setup();
    server.use(
      http.post(`${API}/reparaciones/ingreso-rapido`, () => HttpResponse.json(
        { code: 'LIMITE_PLAN_ALCANZADO', message: 'Alcanzaste el límite.' }, { status: 402 },
      )),
    );
    renderUI(<><ReparacionFormModal isOpen onClose={vi.fn()} editing={null} /><LimitePlanModal /></>);
    await completarMinimos(user);
    await user.click(await screen.findByRole('button', { name: 'Crear reparación' }));

    await user.click(await screen.findByRole('button', { name: 'Entendido' }));

    expect(screen.getByLabelText(/^nombre/i)).toHaveValue('Juan');
    expect(screen.getByLabelText(/teléfono/i)).toHaveValue('1155551234');
    expect(screen.getByLabelText(/^marca/i)).toHaveValue('Apple');
    expect(screen.getByLabelText(/^modelo/i)).toHaveValue('iPhone 12');
    expect(screen.getByLabelText(/problema/i)).toHaveValue('Pantalla rota');
    expect(await screen.findByRole('button', { name: 'Crear reparación' })).toBeEnabled();
  });

  it('conserva lo escrito cuando se renueva el token de la misma sesión', async () => {
    const user = userEvent.setup();
    authStore.getState().login(adminToken, 'admin@ordenfix.test');
    server.use(http.get(`${API}/usuarios`, () => HttpResponse.json([])));
    const { unmount } = renderUI(<ReparacionFormModal isOpen onClose={vi.fn()} editing={null} />);
    await screen.findByLabelText('Técnico asignado');
    await completarMinimos(user);

    act(() => authStore.getState().renewSession(`${adminToken}.renovado`, 'admin@ordenfix.test'));

    expect(screen.getByLabelText(/^nombre/i)).toHaveValue('Juan');
    expect(screen.getByLabelText(/problema/i)).toHaveValue('Pantalla rota');
    unmount();
    authStore.getState().logout();
  });
});

describe('ReparacionFormModal — nombres accesibles', () => {
  it('cada control se anuncia con su etiqueta visible, no con el placeholder', async () => {
    const user = userEvent.setup();
    authStore.getState().login(adminToken, 'admin@ordenfix.test');
    server.use(http.get(`${API}/usuarios`, () => HttpResponse.json([])));
    const { unmount } = renderUI(<ReparacionFormModal isOpen onClose={vi.fn()} editing={null} />);
    await user.click(screen.getByText('Detalles de ingreso (opcional)', { exact: true }));
    await screen.findByLabelText('Técnico asignado');

    const dialog = screen.getByRole('dialog');
    const controles = Array.from(dialog.querySelectorAll<HTMLElement>('input:not([aria-hidden="true"]), select, textarea'));
    expect(controles.length).toBeGreaterThan(20);
    for (const control of controles) {
      const placeholder = control.getAttribute('placeholder');
      if (placeholder) expect(control, control.id).not.toHaveAccessibleName(placeholder);
      expect(control, control.id).toHaveAccessibleName();
      expect((control as HTMLInputElement).labels?.length, control.id).toBeGreaterThan(0);
    }
    expect(screen.getByRole('checkbox', { name: 'Mojado / cayó al agua' })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Tiene bloqueo de pantalla' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Nombre' })).toBeInTheDocument();
    unmount();
    authStore.getState().logout();
  });
});

describe('ReparacionFormModal — cupo mensual del plan gratis', () => {
  const free = (reparacionesEsteMes: number) => http.get(`${API}/suscripcion`, () => HttpResponse.json({
    plan: 'FREE', estado: 'ACTIVA', fechaInicio: '2026-12-01', fechaFinTrial: null, proximoCobro: null,
    reparacionesEsteMes, limiteReparacionesMes: 25, soloLectura: true,
    funciones: { inventario: false, cobros: false, empleadosMultiples: false },
  }));
  const loginAs = (role: 'ROLE_ADMIN' | 'ROLE_USER') => {
    const token = `header.${btoa(JSON.stringify({ sid: 'test-session', auth_time: 1, iat: 1, role, exp: Math.floor(Date.now() / 1000) + 3600 }))}.firma`;
    authStore.getState().login(token, 'cuenta@taller.test');
  };

  it('avisa cuántas quedan cuando son cinco o menos', async () => {
    loginAs('ROLE_ADMIN');
    server.use(free(22), http.get(`${API}/usuarios`, () => HttpResponse.json([])));
    renderUI(<ReparacionFormModal isOpen onClose={vi.fn()} editing={null} />);

    expect(await screen.findByText('Te quedan 3 de 25 este mes')).toBeVisible();
    expect(await screen.findByRole('button', { name: 'Crear reparación' })).not.toHaveAttribute('aria-disabled');
  });

  it('no avisa mientras sobran más de cinco', async () => {
    loginAs('ROLE_ADMIN');
    let consultas = 0;
    server.use(
      http.get(`${API}/suscripcion`, () => {
        consultas += 1;
        return HttpResponse.json({
          plan: 'FREE', estado: 'ACTIVA', fechaInicio: null, fechaFinTrial: null, proximoCobro: null,
          reparacionesEsteMes: 10, limiteReparacionesMes: 25,
          funciones: { inventario: false, cobros: false, empleadosMultiples: false },
        });
      }),
      http.get(`${API}/usuarios`, () => HttpResponse.json([])),
    );
    renderUI(<ReparacionFormModal isOpen onClose={vi.fn()} editing={null} />);
    await waitFor(() => expect(consultas).toBeGreaterThan(0));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByText(/Te quedan \d+ de 25 este mes/)).not.toBeInTheDocument();
  });

  it('con cero deshabilita crear con el motivo y lleva a planes al titular, sin enviar nada', async () => {
    loginAs('ROLE_ADMIN');
    const user = userEvent.setup();
    let altas = 0;
    server.use(
      free(25),
      http.get(`${API}/usuarios`, () => HttpResponse.json([])),
      http.post(`${API}/reparaciones/ingreso-rapido`, () => { altas += 1; return HttpResponse.json({}); }),
    );
    renderUI(<ReparacionFormModal isOpen onClose={vi.fn()} editing={null} />);

    await screen.findAllByText(/Llegaste a las 25 reparaciones/);
    const crear = await screen.findByRole('button', { name: 'Crear reparación' });
    expect(crear).toHaveAttribute('aria-disabled', 'true');
    expect(crear).toHaveAccessibleDescription(/Llegaste a las 25 reparaciones de este mes en el plan gratis\. Activá PRO para seguir cargando\./);
    expect(screen.getByRole('link', { name: 'Ver planes PRO' })).toHaveAttribute('href', '/planes');
    await completarMinimos(user);
    await user.click(crear);
    expect(altas).toBe(0);
  });

  it('al empleado con cero le pide que hable con el titular', async () => {
    loginAs('ROLE_USER');
    server.use(free(25));
    renderUI(<ReparacionFormModal isOpen onClose={vi.fn()} editing={null} />);

    await screen.findAllByText(/Llegaste a las 25 reparaciones/);
    expect(await screen.findByRole('button', { name: 'Crear reparación' })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getAllByText(/Pedile al titular que active PRO/)[0]).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Ver planes PRO' })).not.toBeInTheDocument();
  });

  it('editar una reparación existente no se bloquea por el cupo', async () => {
    loginAs('ROLE_ADMIN');
    server.use(free(25), http.get(`${API}/usuarios`, () => HttpResponse.json([])));
    renderUI(<ReparacionFormModal isOpen onClose={vi.fn()} editing={reparacionEnEdicion} />);
    expect(await screen.findByRole('button', { name: 'Guardar cambios' })).not.toHaveAttribute('aria-disabled');
    expect(screen.queryByText(/Te quedan|Llegaste a las 25/)).not.toBeInTheDocument();
  });
});
