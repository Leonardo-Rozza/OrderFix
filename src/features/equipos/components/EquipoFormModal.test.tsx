import { beforeEach, describe, it, expect, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server, API } from '../../../test/server';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { EquipoFormModal } from './EquipoFormModal';
import type { Cliente } from '../../clientes';
import type { Equipo, TipoEquipo } from '../types';

const clientes: Cliente[] = [
  { id: 1, nombre: 'Ana', apellido: 'Gómez', telefono: '111', email: null, direccion: null },
  { id: 2, nombre: 'Bruno', apellido: 'Ruiz', telefono: '222', email: null, direccion: null },
];

const clientesPage = (content = clientes, page = 0, totalPages = 1) => ({
  content,
  page: { size: 20, number: page, totalElements: content.length, totalPages },
});

const renderUI = renderWithProviders;

describe('EquipoFormModal', () => {
  beforeEach(() => {
    server.use(
      http.get(`${API}/clientes`, () => HttpResponse.json(clientesPage())),
    );
  });

  it('valida con los mensajes propios, sin el globo nativo del navegador', () => {
    renderUI(<EquipoFormModal isOpen onClose={vi.fn()} editing={null} defaultCliente={clientes[0]} />);

    expect(document.getElementById('equipo-form')).toHaveAttribute('novalidate');
  });

  it('crea un equipo asociado al cliente seleccionado', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    let body: Record<string, unknown> | undefined;

    server.use(
      http.post(`${API}/equipos`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ id: 9, ...body }, { status: 201 });
      })
    );

    renderUI(<EquipoFormModal isOpen onClose={onClose} editing={null} />);

    await user.type(screen.getByLabelText(/^marca/i), 'Samsung');
    await user.type(screen.getByLabelText(/^modelo/i), 'A52');
    await user.click(screen.getByLabelText(/cliente/i));
    await user.click(await screen.findByRole('option', { name: /ana/i }));
    await user.click(screen.getByRole('button', { name: /crear equipo/i }));

    await waitFor(() => expect(body).toBeDefined());
    expect(body).toMatchObject({ marca: 'Samsung', modelo: 'A52', clienteId: 1, tipo: 'OTRO' });
    expect(body).not.toHaveProperty('imei');
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(screen.queryByRole('dialog', { name: /¿descartar los cambios\?/i })).not.toBeInTheDocument();
  });

  it('sugiere marcas según el tipo y modelos según la marca, sin borrar lo escrito al cambiar el tipo', async () => {
    const user = userEvent.setup();
    renderUI(<EquipoFormModal isOpen onClose={vi.fn()} editing={null} defaultCliente={clientes[0]} />);

    await user.selectOptions(screen.getByLabelText('Tipo de equipo'), 'NOTEBOOK');
    await user.click(screen.getByLabelText(/^marca/i));
    expect(screen.getByRole('option', { name: 'Lenovo' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Motorola' })).not.toBeInTheDocument();
    await user.keyboard('{Escape}');

    await user.selectOptions(screen.getByLabelText('Tipo de equipo'), 'CELULAR');
    await user.type(screen.getByLabelText(/^marca/i), 'sams');
    await user.click(screen.getByRole('option', { name: 'Samsung' }));
    await user.type(screen.getByLabelText(/^modelo/i), 'a54');
    await user.click(screen.getByRole('option', { name: 'Galaxy A54' }));

    await user.selectOptions(screen.getByLabelText('Tipo de equipo'), 'TV');
    expect(screen.getByLabelText(/^marca/i)).toHaveValue('Samsung');
    expect(screen.getByLabelText(/^modelo/i)).toHaveValue('Galaxy A54');
  });

  it('preselecciona el cliente conocido sin consultar hasta abrir el selector', async () => {
    const user = userEvent.setup();
    let requests = 0;
    server.use(
      http.get(`${API}/clientes`, () => {
        requests += 1;
        return HttpResponse.json(clientesPage());
      }),
    );

    renderUI(<EquipoFormModal isOpen onClose={vi.fn()} editing={null} defaultCliente={clientes[0]} />);
    await waitFor(() => expect(screen.getByLabelText(/cliente/i)).toHaveTextContent(/ana/i));
    expect(requests).toBe(0);

    await user.click(screen.getByLabelText(/cliente/i));
    expect(await screen.findByRole('option', { name: /bruno/i })).toBeVisible();
    expect(requests).toBe(1);
  });

  it('mantiene el error dentro del selector y permite reintentar', async () => {
    const user = userEvent.setup();
    let attempts = 0;
    server.use(
      http.get(`${API}/clientes`, () => {
        attempts += 1;
        return attempts === 1
          ? HttpResponse.json({ message: 'Temporal' }, { status: 500 })
          : HttpResponse.json(clientesPage());
      }),
    );
    renderUI(<EquipoFormModal isOpen onClose={vi.fn()} editing={null} />);

    expect(screen.getByRole('button', { name: /seleccioná un cliente/i })).toBeDisabled();
    await user.click(screen.getByLabelText(/cliente/i));
    expect(await screen.findByRole('alert')).toHaveTextContent(/no pudimos cargar los clientes/i);
    await user.click(screen.getByRole('button', { name: /reintentar/i }));
    expect(await screen.findByRole('option', { name: /ana/i })).toBeVisible();
    expect(attempts).toBe(2);
  });

  it.each<TipoEquipo>(['CELULAR', 'TABLET', 'JOYSTICK'])('reasigna el cliente de %s sin cambiar su tipo', async (tipo) => {
    const user = userEvent.setup();
    let body: Record<string, unknown> | undefined;
    const editing = {
      tipo,
      id: 9,
      marca: 'Samsung',
      modelo: 'A52',
      imei: null,
      color: null,
      descripcion: null,
      clienteId: 1,
      clienteNombre: 'Ana',
      clienteApellido: 'Gómez',
    };
    server.use(
      http.put(`${API}/equipos/9`, async ({ request }) => {
        body = await request.json() as Record<string, unknown>;
        return HttpResponse.json({ ...editing, ...body });
      }),
    );

    renderUI(<EquipoFormModal isOpen onClose={vi.fn()} editing={editing} />);
    expect(screen.getByLabelText(/cliente/i)).toHaveTextContent(/ana gómez/i);

    await user.click(screen.getByLabelText(/cliente/i));
    await user.click(await screen.findByRole('option', { name: /bruno ruiz/i }));
    await user.click(screen.getByRole('button', { name: /guardar cambios/i }));

    await waitFor(() => expect(body).toBeDefined());
    expect(body).toMatchObject({ clienteId: 2, marca: 'Samsung', modelo: 'A52' });
    expect(body).not.toHaveProperty('tipo');
  });

  it.each<TipoEquipo>(['CELULAR', 'TABLET', 'NOTEBOOK', 'CONSOLA', 'JOYSTICK', 'PC_ESCRITORIO', 'MONITOR', 'TV', 'OTRO'])(
    'crea %s sin exigir serie ni credenciales', async (tipo) => {
      const user = userEvent.setup();
      let body: Record<string, unknown> | undefined;
      server.use(http.post(`${API}/equipos`, async ({ request }) => {
        body = await request.json() as Record<string, unknown>;
        return HttpResponse.json({ id: 20, ...body }, { status: 201 });
      }));
      renderUI(<EquipoFormModal isOpen onClose={vi.fn()} editing={null} defaultCliente={clientes[0]} />);
      await user.selectOptions(screen.getByLabelText('Tipo de equipo'), tipo);
      await user.type(screen.getByLabelText(/^marca/i), 'Marca');
      await user.type(screen.getByLabelText(/^modelo/i), 'Modelo');
      expect(screen.getByLabelText('Serie / IMEI')).toHaveAttribute('maxlength', '30');
      await user.click(screen.getByRole('button', { name: 'Crear equipo' }));
      await waitFor(() => expect(body?.tipo).toBe(tipo));
      expect(body).not.toHaveProperty('imei');
      expect(body).not.toHaveProperty('pinDesbloqueo');
    },
  );

  it.each<TipoEquipo>(['NOTEBOOK', 'TABLET', 'JOYSTICK'])('reclasifica a %s sin borrar su serie ni el resto de datos', async (tipo) => {
    const user = userEvent.setup();
    const editing: Equipo = {
      id: 9, tipo: 'OTRO', marca: 'Lenovo', modelo: 'T14', imei: 'NB-000001',
      color: 'Negro', descripcion: 'Con cargador', clienteId: 1, clienteNombre: 'Ana',
    };
    let body: Record<string, unknown> | undefined;
    server.use(http.put(`${API}/equipos/9`, async ({ request }) => {
      body = await request.json() as Record<string, unknown>;
      return HttpResponse.json({ ...editing, ...body });
    }));
    renderUI(<EquipoFormModal isOpen onClose={vi.fn()} editing={editing} />);
    expect(screen.getByLabelText('Tipo de equipo')).toHaveValue('OTRO');
    await user.selectOptions(screen.getByLabelText('Tipo de equipo'), tipo);
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(body).toMatchObject({ tipo, imei: 'NB-000001', color: 'Negro', descripcion: 'Con cargador' }));
  });
});
