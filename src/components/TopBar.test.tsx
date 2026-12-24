import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router';
import { createTestQueryClient, renderWithProviders } from '../test/renderWithProviders';
import { stubViewTransition } from '../test/viewTransition';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { prefetchSection } from '../router/prefetch';
import type { Suscripcion } from '../types';

const mocks = vi.hoisted(() => ({
  isAdmin: false,
  empleadosVenCaja: false,
  logout: vi.fn(),
  subscriptionError: false,
  suscripcion: {
    plan: 'PRO',
    reparacionesEsteMes: 0,
    limiteReparacionesMes: null as number | null,
    ofertaPro: { precioMensual: 456.78, moneda: 'ARS', contratacionDisponible: true } as Suscripcion['ofertaPro'],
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
vi.mock('../hooks/useEmpleadosVenCaja', () => ({ useEmpleadosVenCaja: () => mocks.empleadosVenCaja }));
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
  mocks.empleadosVenCaja = false;
  mocks.subscriptionError = false;
  Object.assign(mocks.suscripcion, {
    plan: 'PRO', reparacionesEsteMes: 0, limiteReparacionesMes: null,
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

import { TopBar } from './TopBar';
import { pageFrame } from './ui';

type Props = Partial<React.ComponentProps<typeof TopBar>>;
const renderTopBar = (path = '/dashboard', props: Props = {}) => render(
  <QueryClientProvider client={createTestQueryClient()}>
    <MemoryRouter initialEntries={[path]}>
      <TopBar {...props} />
      <LocationProbe />
    </MemoryRouter>
  </QueryClientProvider>,
);

const nav = () => screen.getByRole('navigation', { name: 'Principal' });
const openMenu = async () => {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: /^Cuenta de / }));
  return user;
};

describe('TopBar', () => {
  beforeEach(resetMocks);

  it('lives in a header with the logo link and the sections nav', () => {
    renderTopBar('/dashboard');

    expect(screen.getByRole('banner')).toContainElement(nav());
    expect(screen.getByRole('link', { name: 'OrdenFix — Taller CelExpress — Ir al inicio' })).toHaveAttribute('href', '/dashboard');
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
  });

  it('names the logo link for loading and for restricted accounts', () => {
    mocks.identity.isLoading = true;
    const { unmount } = renderTopBar();
    expect(screen.getByRole('link', { name: 'OrdenFix — Cargando taller — Ir al inicio' })).toBeVisible();
    unmount();

    mocks.identity.isLoading = false;
    renderTopBar('/cuenta', { restricted: true });
    const link = screen.getByRole('link', { name: 'OrdenFix — Taller CelExpress — Ir a Cuenta' });
    expect(link).toHaveAttribute('href', '/cuenta');
  });

  it('keeps the full workshop name in the logo link name for long names', () => {
    const tallerLargo = 'Servicio Técnico Integral del Centro y Sucursales Asociadas';
    mocks.identity.taller = tallerLargo;
    renderTopBar();
    expect(screen.getByRole('link', { name: `OrdenFix — Taller ${tallerLargo} — Ir al inicio` })).toBeVisible();
  });

  it('lists the primary sections only, with Inicio as the dashboard label and the active one marked', () => {
    renderTopBar('/clientes/5');

    const links = within(nav()).getAllByRole('link').map((l) => l.textContent?.trim());
    expect(links).toEqual(['Inicio', 'Reparaciones', 'Clientes', 'Equipos', 'Repuestos']);
    expect(within(nav()).getByRole('link', { name: 'Clientes' })).toHaveAttribute('aria-current', 'page');
    expect(within(nav()).getByRole('link', { name: 'Inicio' })).not.toHaveAttribute('aria-current');
    expect(within(nav()).queryByText('Reportes')).not.toBeInTheDocument();
    expect(within(nav()).queryByRole('link', { name: 'Cuenta' })).not.toBeInTheDocument();
    expect(within(nav()).queryByRole('link', { name: 'Plan' })).not.toBeInTheDocument();
  });

  it('shares its side edges with the page content', () => {
    renderTopBar();
    expect(screen.getByRole('banner').firstElementChild).toHaveClass(...pageFrame.split(' '));
  });

  it('marks the active section with its own element, so the mark can slide to the next one', () => {
    renderTopBar('/clientes');
    const marks = nav().querySelectorAll('[data-nav-mark]');
    expect(marks).toHaveLength(1);
    expect(marks[0]).toHaveAttribute('aria-hidden', 'true');
    expect(marks[0]).toHaveClass('[view-transition-name:nav-active]');
    expect(within(nav()).getByRole('link', { name: 'Clientes' })).toContainElement(marks[0] as HTMLElement);
  });

  it('never wraps: nowrap row that scrolls horizontally', () => {
    renderTopBar();
    expect(nav()).toHaveClass('flex-nowrap', 'overflow-x-auto');
  });

  it('hides Números from employees unless the workshop switch is on', () => {
    mocks.funciones.cobros = true;
    renderTopBar();
    expect(within(nav()).queryByRole('link', { name: 'Números' })).not.toBeInTheDocument();
  });

  it('shows Números (path /numeros) and Inventario when the plan enables them', () => {
    mocks.funciones.cobros = true;
    mocks.funciones.inventario = true;
    mocks.empleadosVenCaja = true;
    renderTopBar();
    expect(within(nav()).getByRole('link', { name: 'Números' })).toHaveAttribute('href', '/numeros');
    expect(within(nav()).getByRole('link', { name: 'Inventario' })).toHaveAttribute('href', '/inventario');
  });

  it('asks for the section on focus and pointer down without changing the destination', () => {
    renderTopBar();
    const clientes = within(nav()).getByRole('link', { name: 'Clientes' });
    fireEvent.focus(clientes);
    expect(prefetchSection).toHaveBeenLastCalledWith(expect.anything(), '/clientes');
    fireEvent.pointerDown(within(nav()).getByRole('link', { name: 'Equipos' }));
    expect(prefetchSection).toHaveBeenLastCalledWith(expect.anything(), '/equipos');
    expect(clientes).toHaveAttribute('href', '/clientes');
  });

  it('opens the new repair form from the + button', async () => {
    renderTopBar();
    const plus = screen.getByRole('button', { name: 'Nueva reparación' });
    expect(plus).toHaveAttribute('title', 'Nueva reparación');
    await userEvent.click(plus);
    expect(screen.getByTestId('location')).toHaveTextContent('/reparaciones?nuevo=1');
  });

  it.each([
    ['restricted', { restricted: true }],
    ['previewMode', { previewMode: true }],
    ['accountMode', { accountMode: true }],
  ] as [string, Props][])('hides the + button in %s', (_name, props) => {
    renderTopBar('/cuenta', props);
    expect(screen.queryByRole('button', { name: 'Nueva reparación' })).not.toBeInTheDocument();
  });

  it('restricted accounts reach only Cuenta', async () => {
    mocks.isAdmin = true;
    renderTopBar('/cuenta', { restricted: true, accountMode: true });
    expect(within(nav()).getAllByRole('link').map((l) => l.textContent?.trim())).toEqual(['Cuenta']);
    await openMenu();
    const menu = screen.getByRole('group', { name: 'Cuenta' });
    expect(within(menu).queryByRole('link', { name: 'Empleados' })).not.toBeInTheDocument();
    expect(within(menu).queryByRole('link', { name: 'Plan' })).not.toBeInTheDocument();
  });

  it('preview mode keeps the previous rule: every section except admin-only ones for non-admins', () => {
    renderTopBar('/reparaciones', { previewMode: true, accountMode: true });
    expect(within(nav()).getAllByRole('link').map((l) => l.textContent?.trim())).toEqual([
      'Inicio', 'Reparaciones', 'Clientes', 'Equipos', 'Repuestos', 'Ventas', 'Salidas', 'Números', 'Inventario',
    ]);
  });

  it('shows one Números link, active on both tabs, instead of Cobros and Ganancias', () => {
    mocks.isAdmin = true;
    mocks.funciones = { inventario: true, cobros: true, empleadosMultiples: true };
    renderTopBar('/numeros/ganancias');
    const links = within(nav()).getAllByRole('link').map((l) => l.textContent?.trim());
    expect(links).not.toContain('Cobros');
    expect(links).not.toContain('Ganancias');
    expect(within(nav()).getByRole('link', { name: 'Números' })).toHaveAttribute('aria-current', 'page');
  });

  it('shows Números to an administrator without PRO: Ganancias does not depend on the plan', () => {
    mocks.isAdmin = true;
    mocks.funciones = { inventario: false, cobros: false, empleadosMultiples: false };
    renderTopBar('/dashboard');
    expect(within(nav()).getByRole('link', { name: 'Números' })).toBeVisible();
  });

  it('has the theme toggle next to the account menu', () => {
    renderTopBar();
    expect(screen.getByRole('button', { name: 'Activar modo oscuro' })).toBeVisible();
  });

  it('is icon-only at every desktop width but keeps its accessible name', () => {
    renderTopBar();
    const plus = screen.getByRole('button', { name: 'Nueva reparación' });
    expect(within(plus).queryByText('Nueva reparación')).not.toBeInTheDocument();
    expect(plus).toHaveAttribute('title', 'Nueva reparación');
  });

  it('shows the profile failure in the bar itself, with a visible retry next to the avatar', async () => {
    Object.assign(mocks.identity, { isError: true, nombre: 'fallback@taller.com', iniciales: 'F' });
    renderTopBar();

    const retry = screen.getByRole('button', { name: 'Reintentar perfil' });
    expect(retry).toBeVisible();
    expect(retry).toHaveClass('h-11');
    await userEvent.click(retry);
    expect(mocks.identity.refetch).toHaveBeenCalledOnce();
    expect(screen.queryByRole('group', { name: 'Cuenta' })).not.toBeInTheDocument();
  });

  it('has no retry button when the profile loaded', () => {
    renderTopBar();
    expect(screen.queryByRole('button', { name: 'Reintentar perfil' })).not.toBeInTheDocument();
  });

  describe('section change', () => {
    const goToClientes = async () => {
      renderWithProviders(<TopBar />, {
        initialEntries: ['/dashboard'],
        routePath: '/dashboard',
        // Same shape as the app: the next page arrives as a lazy route.
        additionalRoutes: [{ path: '/clientes', lazy: async () => ({ Component: () => <><TopBar /><p>CLIENTES</p></> }) }],
      });
      await userEvent.click(screen.getByRole('link', { name: 'Clientes' }));
      expect(await screen.findByText('CLIENTES')).toBeVisible();
      expect(screen.getByRole('link', { name: 'Clientes' })).toHaveAttribute('aria-current', 'page');
    };

    it('runs as a view transition, also into a lazy route', async () => {
      const { start, restore } = stubViewTransition();
      try {
        await goToClientes();
        expect(start).toHaveBeenCalledOnce();
      } finally {
        restore();
      }
    });

    it('still navigates when the browser has no view transitions', async () => {
      expect('startViewTransition' in document).toBe(false);
      await goToClientes();
    });
  });
});
