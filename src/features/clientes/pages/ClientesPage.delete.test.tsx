import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { API, server } from '../../../test/server';
import { ClientesPage } from './ClientesPage';
import { MOTIVO_CLIENTE_CON_EQUIPOS, MOTIVO_ELIMINAR_CLIENTE_SOLO_ADMIN } from '../../../config/clientesReglas';
import type { Cliente } from '../types';

const auth = vi.hoisted(() => ({ isAdmin: true }));

vi.mock('../../../layouts/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('../../../store/auth.store', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../store/auth.store')>();
  return { ...actual, useAuth: () => ({ isAdmin: auth.isAdmin }) };
});

vi.mock('../../../utils/toast', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../../utils/toast')>();
  return { ...original, showError: vi.fn(), showSuccess: vi.fn() };
});

const base: Cliente = {
  id: 4,
  nombre: 'Ana',
  apellido: 'Pérez',
  telefono: '1122334455',
  email: null,
  direccion: null,
  equiposCount: 0,
  reparacionesCount: 0,
};

let listRequests = 0;
let deleteCalls = 0;

const mockList = (cliente: Cliente) => {
  listRequests = 0;
  deleteCalls = 0;
  server.use(
    http.get(`${API}/clientes`, () => {
      listRequests += 1;
      return HttpResponse.json({ content: [cliente], page: { number: 0, size: 20, totalElements: 1, totalPages: 1 } });
    }),
    http.get(`${API}/equipos/cliente/${cliente.id}`, () => HttpResponse.json(
      Array.from({ length: cliente.equiposCount ?? 0 }, (_, i) => ({
        id: 100 + i, tipo: 'CELULAR', marca: 'Apple', modelo: `iPhone ${i}`, clienteId: cliente.id,
      })),
    )),
  );
};

const openFicha = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(await screen.findByRole('button', { name: /ver ficha de ana/i }));
  return screen.findByRole('dialog', { name: /ficha de cliente/i });
};

describe('ClientesPage — eliminar', () => {
  beforeEach(() => { auth.isAdmin = true; });

  it('un eliminar rechazado cierra la confirmación y vuelve a leer la lista', async () => {
    const user = userEvent.setup();
    mockList(base);
    server.use(
      http.delete(`${API}/clientes/4`, () => {
        deleteCalls += 1;
        return HttpResponse.json({ code: 'CLIENTE_CON_EQUIPOS' }, { status: 409 });
      }),
    );
    renderWithProviders(<ClientesPage />);

    const ficha = await openFicha(user);
    await user.click(within(ficha).getByRole('button', { name: 'Eliminar' }));
    const confirmacion = await screen.findByRole('dialog', { name: /eliminar cliente/i });
    expect(confirmacion).toHaveTextContent(/no se puede deshacer/i);
    const antes = listRequests;
    await user.click(within(confirmacion).getByRole('button', { name: 'Eliminar' }));

    await waitFor(() => expect(deleteCalls).toBe(1));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /eliminar cliente/i })).not.toBeInTheDocument());
    await waitFor(() => expect(listRequests).toBeGreaterThan(antes));
  });

  it('un eliminar exitoso cierra la confirmación', async () => {
    const user = userEvent.setup();
    mockList(base);
    server.use(http.delete(`${API}/clientes/4`, () => new HttpResponse(null, { status: 204 })));
    renderWithProviders(<ClientesPage />);

    const ficha = await openFicha(user);
    await user.click(within(ficha).getByRole('button', { name: 'Eliminar' }));
    const confirmacion = await screen.findByRole('dialog', { name: /eliminar cliente/i });
    await user.click(within(confirmacion).getByRole('button', { name: 'Eliminar' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('un cliente con equipos muestra el motivo al tocar Eliminar y no abre la confirmación', async () => {
    const user = userEvent.setup();
    mockList({ ...base, equiposCount: 2 });
    server.use(http.delete(`${API}/clientes/4`, () => { deleteCalls += 1; return new HttpResponse(null, { status: 204 }); }));
    renderWithProviders(<ClientesPage />);

    const ficha = await openFicha(user);
    const eliminar = within(ficha).getByRole('button', { name: 'Eliminar' });
    expect(eliminar).toHaveAttribute('aria-disabled', 'true');
    await user.click(eliminar);

    expect(within(ficha).getByRole('status')).toHaveTextContent(MOTIVO_CLIENTE_CON_EQUIPOS);
    expect(screen.queryByRole('dialog', { name: /eliminar cliente/i })).not.toBeInTheDocument();
    expect(deleteCalls).toBe(0);
  });

  it('un no administrador ve Eliminar con el motivo de permisos', async () => {
    auth.isAdmin = false;
    const user = userEvent.setup();
    mockList(base);
    renderWithProviders(<ClientesPage />);

    const ficha = await openFicha(user);
    const eliminar = within(ficha).getByRole('button', { name: 'Eliminar' });
    expect(eliminar).toHaveAttribute('aria-disabled', 'true');
    await user.click(eliminar);

    expect(within(ficha).getByRole('status')).toHaveTextContent(MOTIVO_ELIMINAR_CLIENTE_SOLO_ADMIN);
    expect(screen.queryByRole('dialog', { name: /eliminar cliente/i })).not.toBeInTheDocument();
  });
});

describe('ClientesPage — encabezados', () => {
  it('nombra la columna de reparaciones completa y oculta el encabezado en el celular', async () => {
    mockList(base);
    renderWithProviders(<ClientesPage />);

    const encabezado = await screen.findByText('Reparaciones', { selector: 'div' });
    expect(screen.queryByText('Repar.')).not.toBeInTheDocument();
    expect(encabezado.parentElement).toHaveClass('hidden', 'sm:flex');
  });
});
