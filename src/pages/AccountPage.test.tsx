import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render as renderUi, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Perfil } from '../types';

const mocks = vi.hoisted(() => ({ profile: vi.fn(), layout: vi.fn() }));

vi.mock('../router/accountProfile', () => ({ useAccountProfile: mocks.profile }));
vi.mock('../layouts/DashboardLayout', () => ({
  DashboardLayout: ({ children, ...props }: { children: ReactNode; accountMode: boolean; title: string }) => {
    mocks.layout(props);
    return <>{children}</>;
  },
}));
vi.mock('../components/AccountLegalHistory', () => ({
  AccountLegalHistory: () => <section aria-label="Historial legal propio">Historial legal propio</section>,
}));

import { AccountPage } from './AccountPage';

const render = (content: ReactNode) => renderUi(
  <QueryClientProvider client={new QueryClient()}><MemoryRouter>{content}</MemoryRouter></QueryClientProvider>,
);

const profile: Perfil = {
  usuario: { id: 8, username: 'Ana Técnica', email: 'ana@taller.com', role: 'ADMIN', emailVerificado: true },
  taller: { id: 2, nombre: 'Taller del Centro', telefono: '+54 11 4567-8900' },
};

describe('AccountPage', () => {
  beforeEach(() => {
    mocks.layout.mockClear();
    mocks.profile.mockReturnValue(profile);
    vi.stubEnv('VITE_PRIVACY_EMAIL', '');
    vi.stubEnv('VITE_LEGAL_EMAIL', '');
    vi.stubEnv('VITE_SUPPORT_EMAIL', '');
  });

  afterEach(() => vi.unstubAllEnvs());

  it('muestra la identidad remota y el rol del titular, con historial propio', () => {
    render(<AccountPage />);

    expect(screen.getByRole('heading', { name: 'Tu cuenta', level: 1 })).toBeVisible();
    expect(screen.getByText('Ana Técnica')).toBeVisible();
    expect(screen.getByText('ana@taller.com')).toBeVisible();
    expect(screen.getByText('Titular', { exact: true })).toBeVisible();
    expect(screen.getByText('Taller del Centro')).toBeVisible();
    expect(screen.getByText('+54 11 4567-8900')).toBeVisible();
    expect(screen.getByRole('region', { name: 'Historial legal propio' })).toBeVisible();
    expect(mocks.layout).toHaveBeenCalledWith({ accountMode: true, ownHeading: true, title: 'Tu cuenta' });
    expect(screen.queryByText(/email verificado|email sin verificar|confirmá tu email/i)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Exportar datos' })).toHaveAttribute('href', '/cuenta/exportacion');
    expect(screen.queryByRole('button', { name: /cerrar|exportar|enviar/i })).not.toBeInTheDocument();
  });

  it('lets any signed-in user edit their own name and change their password', () => {
    render(<AccountPage />);
    expect(screen.getByRole('heading', { name: 'Tu nombre' })).toBeVisible();
    expect(screen.getByLabelText('Nombre')).toHaveValue('Ana Técnica');
    expect(screen.getByRole('heading', { name: 'Cambiar contraseña' })).toBeVisible();
    expect(screen.getByLabelText('Contraseña actual', { selector: 'input' })).toBeVisible();
  });

  it('hides the name and password changes while the workshop is closing (restricted access)', () => {
    mocks.profile.mockReturnValue({ ...profile, accesoTaller: 'RESTRICTED' });
    render(<AccountPage />);
    expect(screen.queryByRole('heading', { name: 'Tu nombre' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Cambiar contraseña' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Tu cuenta', level: 1 })).toBeVisible();
  });

  it('shows the same edits to an employee', () => {
    mocks.profile.mockReturnValue({ ...profile, usuario: { ...profile.usuario, role: 'USER' } });
    render(<AccountPage />);
    expect(screen.getByRole('heading', { name: 'Tu nombre' })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Cambiar contraseña' })).toBeVisible();
  });

  it('distingue al empleado y su baja personal sin ofrecer acciones administrativas', () => {
    mocks.profile.mockReturnValue({
      ...profile,
      usuario: { ...profile.usuario, role: 'USER' },
    });
    render(<AccountPage />);

    expect(screen.getByText('Empleado', { exact: true })).toBeVisible();
    expect(screen.getByText(/Podés dar de baja tu propio acceso/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Dar de baja mi acceso' })).toHaveAttribute('href', '/cuenta/baja-acceso');
    expect(screen.queryByText('Titular', { exact: true })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /empleados|cerrar|exportar/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cerrar|exportar|empleados/i })).not.toBeInTheDocument();
  });

  it('no inventa un teléfono cuando el perfil no lo informa', () => {
    mocks.profile.mockReturnValue({ ...profile, taller: { ...profile.taller, telefono: null } });
    render(<AccountPage />);

    expect(screen.getByText('No informado')).toBeVisible();
  });

  it('lets the owner edit the workshop phone and explains why it matters', () => {
    render(<AccountPage />);

    expect(screen.getByLabelText('Teléfono')).toHaveValue('+54 11 4567-8900');
    expect(screen.getByText('Tus clientes lo usan para escribirte por WhatsApp o llamarte desde el link de seguimiento.')).toBeVisible();
  });

  it('shows employees the phone read-only with a note that only the owner changes it', () => {
    mocks.profile.mockReturnValue({ ...profile, usuario: { ...profile.usuario, role: 'USER' } });
    render(<AccountPage />);

    expect(screen.queryByLabelText('Teléfono')).not.toBeInTheDocument();
    expect(screen.getByText('+54 11 4567-8900')).toBeVisible();
    expect(screen.getByText('Solo el titular puede cambiar el nombre y el teléfono del taller.')).toBeVisible();
  });

  it('lets the owner rename the workshop, and only the owner', () => {
    const { unmount } = render(<AccountPage />);
    expect(screen.getByRole('heading', { name: 'Nombre del taller' })).toBeVisible();
    expect(screen.getByLabelText('Nombre que ven tus clientes')).toHaveValue('Taller del Centro');
    unmount();

    mocks.profile.mockReturnValue({ ...profile, usuario: { ...profile.usuario, role: 'USER' } });
    render(<AccountPage />);
    expect(screen.queryByLabelText('Nombre que ven tus clientes')).not.toBeInTheDocument();
    expect(screen.getByText('Taller del Centro')).toBeVisible();
  });

  it('hides the workshop name change while the workshop is closing', () => {
    mocks.profile.mockReturnValue({ ...profile, accesoTaller: 'RESTRICTED' });
    render(<AccountPage />);
    expect(screen.queryByLabelText('Nombre que ven tus clientes')).not.toBeInTheDocument();
  });
});
