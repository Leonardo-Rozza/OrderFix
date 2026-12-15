import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { API, server } from '../../../test/server';
import { EquiposPage } from './EquiposPage';
import { MOTIVO_ELIMINAR_EQUIPO_SOLO_ADMIN, MOTIVO_EQUIPO_CON_REPARACIONES } from '../../../config/clientesReglas';
import type { Equipo } from '../types';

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

vi.mock('../components/EquipoFormModal', () => ({ EquipoFormModal: () => null }));
vi.mock('../components/EquipoReparacionesModal', () => ({ EquipoReparacionesModal: () => null }));

const base: Equipo = {
  tipo: 'CELULAR',
  id: 8,
  marca: 'Apple',
  modelo: 'iPhone 13',
  imei: null,
  color: null,
  descripcion: null,
  clienteId: 4,
  clienteNombre: 'Ana',
  clienteApellido: 'Pérez',
  reparacionesCount: 0,
};

let listRequests = 0;
let deleteCalls = 0;

const mockList = (equipo: Equipo) => {
  listRequests = 0;
  deleteCalls = 0;
  server.use(
    http.get(`${API}/equipos`, () => {
      listRequests += 1;
      return HttpResponse.json({ content: [equipo], page: { number: 0, size: 20, totalElements: 1, totalPages: 1 } });
    }),
  );
};

describe('EquiposPage — eliminar', () => {
  beforeEach(() => { auth.isAdmin = true; });

  it('un eliminar rechazado cierra la confirmación y vuelve a leer la lista', async () => {
    const user = userEvent.setup();
    mockList(base);
    server.use(
      http.delete(`${API}/equipos/8`, () => {
        deleteCalls += 1;
        return HttpResponse.json({ code: 'EQUIPO_CON_REPARACIONES' }, { status: 409 });
      }),
    );
    renderWithProviders(<EquiposPage />);

    await user.click(await screen.findByRole('button', { name: 'Eliminar' }));
    const confirmacion = await screen.findByRole('dialog', { name: /eliminar equipo/i });
    expect(confirmacion).toHaveTextContent(/no se puede deshacer/i);
    const antes = listRequests;
    await user.click(within(confirmacion).getByRole('button', { name: 'Eliminar' }));

    await waitFor(() => expect(deleteCalls).toBe(1));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(listRequests).toBeGreaterThan(antes));
  });

  it('un eliminar exitoso cierra la confirmación', async () => {
    const user = userEvent.setup();
    mockList(base);
    server.use(http.delete(`${API}/equipos/8`, () => new HttpResponse(null, { status: 204 })));
    renderWithProviders(<EquiposPage />);

    await user.click(await screen.findByRole('button', { name: 'Eliminar' }));
    const confirmacion = await screen.findByRole('dialog', { name: /eliminar equipo/i });
    await user.click(within(confirmacion).getByRole('button', { name: 'Eliminar' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('un equipo con reparaciones muestra el motivo al tocar Eliminar y no abre la confirmación', async () => {
    const user = userEvent.setup();
    mockList({ ...base, reparacionesCount: 2 });
    server.use(http.delete(`${API}/equipos/8`, () => { deleteCalls += 1; return new HttpResponse(null, { status: 204 }); }));
    renderWithProviders(<EquiposPage />);

    const eliminar = await screen.findByRole('button', { name: 'Eliminar' });
    expect(eliminar).toHaveAttribute('aria-disabled', 'true');
    expect(eliminar).toHaveAccessibleDescription(MOTIVO_EQUIPO_CON_REPARACIONES);
    await user.click(eliminar);

    expect(screen.getByRole('status')).toHaveTextContent(MOTIVO_EQUIPO_CON_REPARACIONES);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(deleteCalls).toBe(0);
  });

  it('un no administrador ve Eliminar con el motivo de permisos', async () => {
    auth.isAdmin = false;
    const user = userEvent.setup();
    mockList(base);
    renderWithProviders(<EquiposPage />);

    const eliminar = await screen.findByRole('button', { name: 'Eliminar' });
    expect(eliminar).toHaveAttribute('aria-disabled', 'true');
    await user.click(eliminar);

    expect(screen.getByRole('status')).toHaveTextContent(MOTIVO_ELIMINAR_EQUIPO_SOLO_ADMIN);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('muestra las reparaciones con la palabra completa', async () => {
    mockList({ ...base, reparacionesCount: 1 });
    renderWithProviders(<EquiposPage />);

    expect(await screen.findByText('1 reparación')).toBeInTheDocument();
  });
});
