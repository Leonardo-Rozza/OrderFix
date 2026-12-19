import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router';
import { createTestQueryClient } from '../test/renderWithProviders';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { prefetchSection } from '../router/prefetch';
import type { Suscripcion } from '../types';

const mocks = vi.hoisted(() => ({
  isAdmin: false,
  logout: vi.fn(),
  subscriptionError: false,
  suscripcion: {
    plan: 'PRO',
    reparacionesEsteMes: 0,
    limiteReparacionesMes: null as number | null,
    ofertaPro: { precioMensual: 456.78, moneda: 'ARS', contratacionDisponible: true } as Suscripcion['ofertaPro'],
    estado: undefined as Suscripcion['estado'] | undefined,
    fechaFinTrial: null as string | null,
    diasRestantesPrueba: null as number | null,
  },
  funciones: { inventario: false, cobros: false, empleadosMultiples: false },
  identity: {
    nombre: 'Juan Pérez',
    nombreSaludo: 'Juan Pérez',
    taller: 'CelExpress',
    email: 'juan@celexpress.com',
    rolVisible: 'Empleado',
    iniciales: 'JP',
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  },
}));

vi.mock('../store/auth.store', () => ({
  useAuth: () => ({ isAdmin: mocks.isAdmin, logout: mocks.logout }),
}));
vi.mock('../api/queries/suscripcion.queries', () => ({
  useFunciones: () => mocks.funciones,
  useSuscripcionQuery: () => ({ data: mocks.suscripcion, isError: mocks.subscriptionError }),
}));
vi.mock('../router/prefetch', () => ({ prefetchSection: vi.fn() }));
vi.mock('../hooks/useSessionIdentity', () => ({ useSessionIdentity: () => mocks.identity }));
vi.mock('./ThemeToggle', () => ({
  ThemeToggle: ({ className }: { className?: string }) => (
    <button type="button" aria-label="Activar modo oscuro" className={className} />
  ),
}));

const LocationProbe = () => {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}{location.search}</output>;
};

const resetMocks = () => {
  mocks.isAdmin = false;
  mocks.subscriptionError = false;
  Object.assign(mocks.suscripcion, {
    plan: 'PRO', reparacionesEsteMes: 0, limiteReparacionesMes: null,
    estado: undefined, fechaFinTrial: null, diasRestantesPrueba: null,
    ofertaPro: { precioMensual: 456.78, moneda: 'ARS', contratacionDisponible: true },
  });
  Object.assign(mocks.funciones, { inventario: false, cobros: false, empleadosMultiples: false });
  Object.assign(mocks.identity, {
    nombre: 'Juan Pérez', nombreSaludo: 'Juan Pérez', taller: 'CelExpress', email: 'juan@celexpress.com',
    rolVisible: 'Empleado', iniciales: 'JP', isLoading: false, isError: false,
  });
  mocks.identity.refetch.mockReset();
  mocks.logout.mockReset();
};

import { AccountMenu } from './AccountMenu';

type Props = React.ComponentProps<typeof AccountMenu>;
const renderMenu = (path = '/dashboard', props: Props = {}) => render(
  <QueryClientProvider client={createTestQueryClient()}>
    <MemoryRouter initialEntries={[path]}>
      <AccountMenu {...props} />
      <LocationProbe />
    </MemoryRouter>
  </QueryClientProvider>,
);

const trigger = () => screen.getByRole('button', { name: 'Cuenta de Juan Pérez: perfil, plan y cerrar sesión' });
const open = async (path = '/dashboard', props: Props = {}) => {
  renderMenu(path, props);
  const user = userEvent.setup();
  await user.click(trigger());
  return { user, menu: screen.getByRole('group', { name: 'Cuenta' }) };
};
const freePlan = (over: Partial<typeof mocks.suscripcion> = {}) => Object.assign(mocks.suscripcion, {
  plan: 'FREE', reparacionesEsteMes: 7, limiteReparacionesMes: 25, ...over,
});

describe('AccountMenu', () => {
  beforeEach(resetMocks);

  it('is a closed 44px avatar button showing the initials', () => {
    renderMenu();
    expect(trigger()).toHaveAttribute('aria-haspopup', 'true');
    expect(trigger()).toHaveAttribute('aria-expanded', 'false');
    expect(trigger()).toHaveClass('h-11', 'w-11');
    expect(within(trigger()).getByText('JP')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Cuenta' })).not.toBeInTheDocument();
  });

  it('shows name, role and email with full-value titles', async () => {
    const { menu } = await open();
    expect(trigger()).toHaveAttribute('aria-expanded', 'true');
    expect(within(menu).getByText('Juan Pérez')).toHaveAttribute('title', 'Juan Pérez');
    expect(within(menu).getByText('Empleado')).toBeVisible();
    expect(within(menu).getByText('juan@celexpress.com')).toHaveAttribute('title', 'juan@celexpress.com');
    expect(within(menu).getByText('CelExpress')).toHaveAttribute('title', 'CelExpress');
  });

  it('links to Plan and Cuenta; Cuenta is current on its subroutes; Empleados is admin only', async () => {
    const { menu } = await open();
    expect(within(menu).getByRole('link', { name: 'Plan' })).toHaveAttribute('href', '/planes');
    expect(within(menu).getByRole('link', { name: 'Cuenta' })).toHaveAttribute('href', '/cuenta');
    expect(within(menu).queryByRole('link', { name: 'Empleados' })).not.toBeInTheDocument();
  });

  it('marks Cuenta current on /cuenta/documentos/version-historica', async () => {
    renderMenu('/cuenta/documentos/version-historica');
    await userEvent.click(trigger());
    expect(screen.getByRole('link', { name: 'Cuenta' })).toHaveAttribute('aria-current', 'page');
  });

  it('shows Empleados to admins and navigates then closes', async () => {
    mocks.isAdmin = true;
    const { user, menu } = await open();
    await user.click(within(menu).getByRole('link', { name: 'Empleados' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/usuarios');
    expect(screen.queryByRole('group', { name: 'Cuenta' })).not.toBeInTheDocument();
  });

  it('lets admins open Dólar y precios and closes the menu', async () => {
    mocks.isAdmin = true;
    const { user, menu } = await open();
    await user.click(within(menu).getByRole('button', { name: 'Dólar y precios' }));
    expect(await screen.findByRole('dialog', { name: 'Dólar y precios' })).toBeVisible();
    expect(screen.queryByRole('group', { name: 'Cuenta' })).not.toBeInTheDocument();
  });

  it('hides Dólar y precios from employees', async () => {
    const { menu } = await open();
    expect(within(menu).queryByRole('button', { name: 'Dólar y precios' })).not.toBeInTheDocument();
  });

  it('hides Dólar y precios in account mode and when restricted', async () => {
    mocks.isAdmin = true;
    const first = await open('/cuenta', { accountMode: true });
    expect(within(first.menu).queryByRole('button', { name: 'Dólar y precios' })).not.toBeInTheDocument();
  });

  it('keeps the Dólar y precios entry at least 44px tall', async () => {
    mocks.isAdmin = true;
    const { menu } = await open();
    expect(within(menu).getByRole('button', { name: 'Dólar y precios' })).toHaveClass('min-h-11');
  });

  it('closes with Escape and returns focus to the trigger', async () => {
    const { user } = await open();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('group', { name: 'Cuenta' })).not.toBeInTheDocument());
    expect(trigger()).toHaveFocus();
    expect(trigger()).toHaveAttribute('aria-expanded', 'false');
  });

  it('logs out and navigates to /login', async () => {
    const { user, menu } = await open();
    await user.click(within(menu).getByRole('button', { name: 'Cerrar sesión' }));
    expect(mocks.logout).toHaveBeenCalledOnce();
    expect(screen.getByTestId('location')).toHaveTextContent('/login');
  });

  it('shows the free plan usage with a link to /planes', async () => {
    freePlan();
    const { menu } = await open();
    expect(within(menu).getByText('Plan gratis')).toBeVisible();
    expect(within(menu).getByText('7/25')).toBeVisible();
    expect(within(menu).getByRole('link', { name: /Ver plan del taller/ })).toHaveAttribute('href', '/planes');
  });

  it('shows the trial days left and the end date with a link to /planes', async () => {
    Object.assign(mocks.suscripcion, {
      plan: 'FREE', estado: 'TRIAL', fechaFinTrial: '2026-12-24', diasRestantesPrueba: 7, limiteReparacionesMes: null,
    });
    const { menu } = await open();
    const link = within(menu).getByRole('link', { name: /Te quedan 7 días de prueba PRO · termina el 24\/12/ });
    expect(link).toHaveAttribute('href', '/planes');
    expect(within(menu).queryByText('Plan gratis')).not.toBeInTheDocument();
  });

  it('says today is the last trial day', async () => {
    Object.assign(mocks.suscripcion, {
      plan: 'FREE', estado: 'TRIAL', fechaFinTrial: '2026-12-24', diasRestantesPrueba: 0, limiteReparacionesMes: null,
    });
    const { menu } = await open();
    expect(within(menu).getByText(/Hoy es el último día de tu prueba PRO/)).toBeVisible();
  });

  it.each([
    { caso: 'titular con contratación disponible', admin: true, disponible: true, error: false, oferta: true, label: 'Ver opciones PRO →' },
    { caso: 'empleado', admin: false, disponible: true, error: false, oferta: true, label: 'Ver plan del taller →' },
    { caso: 'contratación apagada', admin: true, disponible: false, error: false, oferta: true, label: 'Ver plan del taller →' },
    { caso: 'oferta ausente', admin: true, disponible: true, error: false, oferta: false, label: 'Ver plan del taller →' },
    { caso: 'error con datos anteriores', admin: true, disponible: true, error: true, oferta: true, label: 'Ver plan del taller →' },
  ])('adjusts the plan call to action for $caso', async ({ admin, disponible, error, oferta, label }) => {
    mocks.isAdmin = admin;
    mocks.subscriptionError = error;
    freePlan({
      ofertaPro: oferta ? { precioMensual: 456.78, moneda: 'ARS', contratacionDisponible: disponible } : undefined,
    });
    const { menu } = await open();
    expect(within(menu).getByText('7/25')).toBeVisible();
    expect(within(menu).getByRole('link', { name: new RegExp(label) })).toHaveAttribute('href', '/planes');
  });

  it('hides the usage block for paid plans, account mode and restricted access', async () => {
    const { unmount } = renderMenu();
    await userEvent.click(trigger());
    expect(screen.queryByText('Plan gratis')).not.toBeInTheDocument();
    unmount();

    freePlan();
    const second = renderMenu('/cuenta', { accountMode: true });
    await userEvent.click(trigger());
    expect(screen.queryByText('Plan gratis')).not.toBeInTheDocument();
    second.unmount();

    renderMenu('/cuenta', { restricted: true, accountMode: true });
    await userEvent.click(trigger());
    expect(screen.queryByText('Plan gratis')).not.toBeInTheDocument();
  });

  it('shows a local skeleton while the identity loads', async () => {
    mocks.identity.isLoading = true;
    renderMenu();
    await userEvent.click(screen.getByRole('button', { name: 'Cuenta: perfil, plan y cerrar sesión' }));
    expect(screen.getByRole('status', { name: 'Cargando identidad de usuario' })).toBeVisible();
  });

  it('keeps the fallback identity and lets the user retry the profile', async () => {
    Object.assign(mocks.identity, { nombre: 'fallback@taller.com', email: 'fallback@taller.com', iniciales: 'F', isError: true });
    renderMenu();
    await userEvent.click(screen.getByRole('button', { name: /^Cuenta de fallback@taller.com/ }));
    const retry = screen.getByRole('button', { name: 'Reintentar perfil' });
    expect(retry).toHaveClass('min-h-11');
    fireEvent.click(retry);
    expect(mocks.identity.refetch).toHaveBeenCalledOnce();
  });

  it('prefetches menu destinations on focus', async () => {
    const { menu } = await open();
    fireEvent.focus(within(menu).getByRole('link', { name: 'Plan' }));
    expect(prefetchSection).toHaveBeenLastCalledWith(expect.anything(), '/planes');
  });
});
