import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Usuario } from '../types';
import { renderWithProviders } from '../test/renderWithProviders';

const mocks = vi.hoisted(() => ({
  updateUsuario: vi.fn(),
  reenviar: vi.fn(),
  reenviarPending: false,
  reenviarVariables: undefined as { id: number; email: string } | undefined,
  empleadosMultiples: true,
  pending: false,
  variables: undefined as { id: number; active: boolean } | undefined,
  perfilId: 1 as number | undefined,
}));

const usuarios: Usuario[] = [
  {
    id: 1,
    username: 'titular',
    email: 'admin@taller.com',
    role: 'ADMIN',
    active: true,
  },
  {
    id: 2,
    username: 'tecnico',
    email: 'tecnico@taller.com',
    role: 'USER',
    active: true,
  },
];

vi.mock('../layouts/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('../api/queries/usuarios.queries', () => ({
  useUsuariosQuery: () => ({
    data: usuarios,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));

vi.mock('../api/queries/suscripcion.queries', () => ({
  useFunciones: () => ({ empleadosMultiples: mocks.empleadosMultiples }),
}));

vi.mock('../api/mutations/usuarios.mutations', () => ({
  useReenviarInvitacionMutation: () => ({
    isPending: mocks.reenviarPending,
    variables: mocks.reenviarVariables,
    mutate: mocks.reenviar,
  }),
  useUpdateUsuarioMutation: () => ({
    isPending: mocks.pending,
    variables: mocks.variables,
    mutate: mocks.updateUsuario,
  }),
}));

vi.mock('../api/queries/perfil.queries', () => ({
  usePerfilQuery: () => ({
    data: mocks.perfilId === undefined ? undefined : { usuario: { id: mocks.perfilId, email: 'otro@taller.com' } },
  }),
}));

vi.mock('../store/auth.store', () => ({
  useAuth: () => ({ isAdmin: true, email: 'admin@taller.com' }),
}));

vi.mock('../components/UsuarioFormModal', () => ({ UsuarioFormModal: () => null }));
vi.mock('../components/UsuarioEditModal', () => ({
  UsuarioEditModal: ({ usuario, onClose }: { usuario: { username: string }; onClose: () => void }) => (
    <div role="dialog" aria-label={`Editando ${usuario.username}`}><button type="button" onClick={onClose}>Cerrar edición</button></div>
  ),
}));

import { UsuariosPage } from './UsuariosPage';

describe('UsuariosPage — rol del titular', () => {
  beforeEach(() => {
    mocks.updateUsuario.mockClear();
    mocks.reenviar.mockClear();
    mocks.reenviarPending = false;
    mocks.reenviarVariables = undefined;
    mocks.empleadosMultiples = true;
    mocks.pending = false;
    mocks.variables = undefined;
    mocks.perfilId = 1;
    usuarios[0].emailVerificado = true;
    usuarios[1].active = true;
    delete usuarios[1].emailVerificado;
  });

  it.each([
    [true, true], [true, false], [false, true], [false, false],
  ])('separates activation %s from email verification %s', (active, verified) => {
    usuarios[1].active = active;
    usuarios[1].emailVerificado = verified;
    render(<UsuariosPage />);
    const employeeIdentity = within(screen.getByText('tecnico@taller.com').parentElement!);
    const expected = verified ? 'Email verificado' : 'Invitación pendiente';
    expect(employeeIdentity.getByText(expected, { exact: true })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /verificar/i })).not.toBeInTheDocument();
    if (verified) expect(screen.queryByRole('button', { name: /reenviar/i })).not.toBeInTheDocument();
    const row = screen.getByText('tecnico@taller.com').closest('[data-usuario-id]') as HTMLElement;
    expect(within(row).getByText(active ? 'Activo' : 'Inactivo', { exact: true }).tagName).not.toBe('BUTTON');
    expect(within(row).getByRole('button', { name: `${active ? 'Desactivar' : 'Activar'} a tecnico` })).toBeEnabled();
  });

  it('explains what the module includes instead of a permanent hint', async () => {
    render(<UsuariosPage />);
    expect(screen.queryByText(/Gestioná los empleados de tu taller/)).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: '¿Qué incluye?' }));
    expect(screen.getByRole('note', { name: 'Qué muestra Empleados' })).toHaveTextContent('Solo el titular puede invitar o desactivar empleados');
  });

  it('explains the pending invitation: they must open the link to create their password', () => {
    usuarios[1].emailVerificado = false;
    render(<UsuariosPage />);
    expect(screen.getByText('Invitación pendiente')).toBeInTheDocument();
    expect(screen.getByText('Todavía no abrió el link del email para crear su contraseña.')).toBeInTheDocument();
    expect(screen.queryByText('Falta confirmar el email')).not.toBeInTheDocument();
  });

  it('offers to resend the invitation next to the pending state and sends id and email', async () => {
    const user = userEvent.setup();
    usuarios[1].emailVerificado = false;
    render(<UsuariosPage />);
    const identity = within(screen.getByText('tecnico@taller.com').parentElement!);
    await user.click(identity.getByRole('button', { name: 'Reenviar invitación a tecnico' }));
    expect(mocks.reenviar).toHaveBeenCalledExactlyOnceWith({ id: 2, email: 'tecnico@taller.com' });
  });

  it('shows which row is resending and keeps the others usable', () => {
    usuarios[1].emailVerificado = false;
    mocks.reenviarPending = true;
    mocks.reenviarVariables = { id: 2, email: 'tecnico@taller.com' };
    render(<UsuariosPage />);
    expect(screen.getByRole('button', { name: 'Reenviar invitación a tecnico' })).toBeDisabled();
    expect(screen.getByText('Enviando…')).toBeInTheDocument();
  });

  it('for an inactive pending employee the resend explains why it cannot be used', async () => {
    const user = userEvent.setup();
    usuarios[1].emailVerificado = false;
    usuarios[1].active = false;
    render(<UsuariosPage />);
    const resend = screen.getByRole('button', { name: 'Reenviar invitación a tecnico' });
    expect(resend).toHaveAccessibleDescription('Está desactivado: activalo primero para reenviarle la invitación.');
    await user.click(resend);
    expect(screen.getByRole('status')).toHaveTextContent('Está desactivado: activalo primero para reenviarle la invitación.');
    expect(mocks.reenviar).not.toHaveBeenCalled();
  });

  it('opens the edit dialog for an employee', async () => {
    const user = userEvent.setup();
    render(<UsuariosPage />);
    await user.click(screen.getByRole('button', { name: 'Editar a tecnico' }));
    expect(screen.getByRole('dialog', { name: 'Editando tecnico' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cerrar edición' }));
    expect(screen.queryByRole('dialog', { name: 'Editando tecnico' })).not.toBeInTheDocument();
  });

  it('on your own row editing points to Cuenta instead of opening the dialog', async () => {
    const user = userEvent.setup();
    render(<UsuariosPage />);
    const own = screen.getByRole('button', { name: 'Editar a titular' });
    expect(own).toHaveAccessibleDescription('Tu nombre lo cambiás desde Cuenta.');
    await user.click(own);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('asks for confirmation before deactivating and only then calls the mutation', async () => {
    const user = userEvent.setup();
    render(<UsuariosPage />);
    await user.click(screen.getByRole('button', { name: 'Desactivar a tecnico' }));
    expect(mocks.updateUsuario).not.toHaveBeenCalled();
    const dialog = screen.getByRole('dialog', { name: '¿Desactivar a tecnico?' });
    expect(dialog).toHaveTextContent('No va a poder entrar al sistema. Sus reparaciones y cobros quedan como están. Podés volver a activarlo cuando quieras.');
    await user.click(within(dialog).getByRole('button', { name: 'Desactivar' }));
    expect(mocks.updateUsuario).toHaveBeenCalledExactlyOnceWith({ id: 2, active: false });
  });

  it('cancelling the confirmation does not deactivate', async () => {
    const user = userEvent.setup();
    render(<UsuariosPage />);
    await user.click(screen.getByRole('button', { name: 'Desactivar a tecnico' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancelar' }));
    expect(mocks.updateUsuario).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('reactivating needs no confirmation', async () => {
    const user = userEvent.setup();
    usuarios[1].active = false;
    render(<UsuariosPage />);
    await user.click(screen.getByRole('button', { name: 'Activar a tecnico' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(mocks.updateUsuario).toHaveBeenCalledExactlyOnceWith({ id: 2, active: true });
  });

  it('on your own row the action explains why it cannot be used and does nothing', async () => {
    const user = userEvent.setup();
    render(<UsuariosPage />);
    const own = screen.getByRole('button', { name: 'Desactivar a titular' });
    expect(own).toHaveAccessibleDescription('No podés desactivar tu propia cuenta.');
    await user.click(own);
    expect(screen.getByRole('status')).toHaveTextContent('No podés desactivar tu propia cuenta.');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(mocks.updateUsuario).not.toHaveBeenCalled();
  });

  it('marks "(vos)" by user id, not by email', () => {
    mocks.perfilId = 2;
    render(<UsuariosPage />);
    const mine = screen.getAllByText('(vos)');
    expect(mine).toHaveLength(1);
    expect(mine[0].parentElement).toHaveTextContent('tecnico');
  });

  it('falls back to the normalized session email while the profile is not loaded', () => {
    mocks.perfilId = undefined;
    render(<UsuariosPage />);
    expect(screen.getAllByText('(vos)')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Desactivar a titular' })).toHaveAttribute('aria-disabled', 'true');
  });

  it('only the row being saved shows pending; the others stay usable', () => {
    mocks.pending = true;
    mocks.variables = { id: 2, active: false };
    usuarios.push({ id: 3, username: 'otra', email: 'otra@taller.com', role: 'USER', active: true });
    try {
      render(<UsuariosPage />);
      expect(screen.getByRole('button', { name: 'Desactivar a tecnico' })).toBeDisabled();
      expect(screen.getByText('Guardando…')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Desactivar a otra' })).toBeEnabled();
    } finally {
      usuarios.pop();
    }
  });

  it('does not infer verification from an older response that omits the field', () => {
    render(<UsuariosPage />);
    const employeeIdentity = within(screen.getByText('tecnico@taller.com').parentElement!);
    expect(employeeIdentity.queryByText('Verificación de email no disponible')).not.toBeInTheDocument();
    expect(employeeIdentity.queryByText('Invitación pendiente')).not.toBeInTheDocument();
    expect(employeeIdentity.queryByText('Email verificado')).not.toBeInTheDocument();
  });

  it('updates the displayed verification when the existing query returns new data', () => {
    usuarios[1].emailVerificado = false;
    const { rerender } = render(<UsuariosPage />);
    const employeeIdentity = within(screen.getByText('tecnico@taller.com').parentElement!);
    expect(employeeIdentity.getByText('Invitación pendiente')).toBeInTheDocument();
    usuarios[1].emailVerificado = true;
    rerender(<UsuariosPage />);
    expect(employeeIdentity.getByText('Email verificado')).toBeInTheDocument();
    expect(employeeIdentity.queryByText('Invitación pendiente')).not.toBeInTheDocument();
    expect(mocks.updateUsuario).not.toHaveBeenCalled();
  });

  it('muestra roles sólo lectura y no permite promover empleados a ADMIN', async () => {
    const user = userEvent.setup();
    render(<UsuariosPage />);

    await user.click(screen.getByRole('button', { name: '¿Qué incluye?' }));
    expect(screen.getByRole('note')).toHaveTextContent(/solo el titular puede invitar o desactivar empleados/i);
    expect(screen.getByText('Titular', { exact: true })).toBeInTheDocument();
    expect(screen.queryByText(/administrador titular/i)).not.toBeInTheDocument();
    expect(screen.getByText('Empleado', { exact: true })).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /admin/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Desactivar a tecnico' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Desactivar' }));
    expect(mocks.updateUsuario).toHaveBeenCalledWith({ id: 2, active: false });
    expect(mocks.updateUsuario).not.toHaveBeenCalledWith(expect.objectContaining({ role: expect.anything() }));
  });

  it('en el plan gratis explica la regla y lleva a planes sin recargar la página', async () => {
    mocks.empleadosMultiples = false;
    const { router } = renderWithProviders(<UsuariosPage />, {
      initialEntries: ['/usuarios'],
      routePath: '/usuarios',
      additionalRoutes: [{ path: '/planes', element: <div>PANTALLA PLANES</div> }],
    });

    expect(screen.getByText(/El plan gratis incluye 1 usuario: el titular/)).toBeVisible();
    expect(screen.getByText(/los empleados que ya cargaste vuelven a entrar al activar PRO/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Nuevo empleado' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: 'Ver planes' }));
    expect(router.state.location.pathname).toBe('/planes');
    expect(screen.getByText('PANTALLA PLANES')).toBeVisible();
  });
});
