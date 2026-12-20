import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router';
import { createTestQueryClient, renderWithProviders } from '../test/renderWithProviders';
import { stubViewTransition } from '../test/viewTransition';
import { BottomNav } from './BottomNav';
import { prefetchSection } from '../router/prefetch';

const { useAuthMock, useFuncionesMock, empleadosVenCajaMock } = vi.hoisted(() => ({
  useAuthMock: vi.fn(),
  empleadosVenCajaMock: vi.fn(() => false),
  useFuncionesMock: vi.fn(),
}));

vi.mock('../store/auth.store', () => ({
  useAuth: useAuthMock,
}));

vi.mock('../hooks/useEmpleadosVenCaja', () => ({ useEmpleadosVenCaja: empleadosVenCajaMock }));

vi.mock('../router/prefetch', () => ({ prefetchSection: vi.fn() }));

vi.mock('../api/queries/suscripcion.queries', () => ({
  useFunciones: useFuncionesMock,
}));

const LocationProbe = () => {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}</output>;
};

const renderBottomNav = (path = '/dashboard') => render(
  <QueryClientProvider client={createTestQueryClient()}>
    <MemoryRouter initialEntries={[path]}>
      <BottomNav />
      <LocationProbe />
    </MemoryRouter>
  </QueryClientProvider>,
);

const openMore = async (path = '/dashboard') => {
  renderBottomNav(path);
  const user = userEvent.setup();
  const trigger = screen.getByRole('button', { name: 'Más' });
  await user.click(trigger);
  return { user, trigger, dialog: screen.getByRole('dialog', { name: 'Más herramientas' }) };
};

describe('BottomNav', () => {
  beforeEach(() => {
    useAuthMock.mockReturnValue({ isAdmin: false });
    empleadosVenCajaMock.mockReturnValue(false);
    useFuncionesMock.mockReturnValue({
      inventario: false,
      cobros: false,
      empleadosMultiples: false,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });
  });

  it('mantiene exactamente cinco destinos primarios y mueve Plan fuera de la barra', () => {
    renderBottomNav();

    const nav = screen.getByRole('navigation', { name: 'Principal' });
    expect(within(nav).getAllByRole('link')).toHaveLength(4);
    expect(within(nav).getAllByRole('button')).toHaveLength(1);
    expect(nav.querySelectorAll('a, button')).toHaveLength(5);

    expect(within(nav).getByRole('link', { name: 'Inicio' })).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getByRole('link', { name: 'Reparaciones' })).toBeVisible();
    expect(within(nav).getByRole('link', { name: 'Clientes' })).toBeVisible();
    expect(within(nav).getByRole('link', { name: 'Equipos' })).toBeVisible();
    expect(within(nav).getByRole('button', { name: 'Más' })).toHaveAttribute('aria-haspopup', 'dialog');
    expect(within(nav).queryByRole('link', { name: 'Plan' })).not.toBeInTheDocument();
  });

  it('incluye Plan dentro de la bandeja Más', async () => {
    const { trigger, dialog } = await openMore();

    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(within(dialog).getByRole('link', { name: 'Plan' })).toHaveAttribute('href', '/planes');
  });

  it('para USER FREE muestra Repuestos, Plan y Cuenta', async () => {
    const { dialog } = await openMore();

    expect(within(dialog).getAllByRole('link').map((link) => link.textContent?.trim())).toEqual([
      'Repuestos',
      'Plan',
      'Cuenta',
    ]);
    expect(within(dialog).queryByRole('link', { name: 'Empleados' })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('link', { name: 'Inventario' })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('link', { name: 'Números' })).not.toBeInTheDocument();
    expect(within(dialog).queryByText('Reportes')).not.toBeInTheDocument();
  });

  it('para USER sin el interruptor de caja del día no muestra Números', async () => {
    useFuncionesMock.mockReturnValue({
      inventario: true,
      cobros: true,
      empleadosMultiples: true,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });

    const { dialog } = await openMore();

    expect(within(dialog).getByRole('link', { name: 'Inventario' })).toBeVisible();
    expect(within(dialog).queryByRole('link', { name: 'Números' })).not.toBeInTheDocument();
  });

  it('para USER con funciones habilitadas muestra Inventario y Números, pero no Empleados', async () => {
    empleadosVenCajaMock.mockReturnValue(true);
    useFuncionesMock.mockReturnValue({
      inventario: true,
      cobros: true,
      empleadosMultiples: true,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });

    const { dialog } = await openMore();

    expect(within(dialog).getByRole('link', { name: 'Inventario' })).toBeVisible();
    expect(within(dialog).getByRole('link', { name: 'Números' })).toHaveAttribute('href', '/numeros');
    expect(within(dialog).queryByRole('link', { name: 'Empleados' })).not.toBeInTheDocument();
  });

  it('para ADMIN FREE agrega Empleados sin exponer funciones deshabilitadas', async () => {
    useAuthMock.mockReturnValue({ isAdmin: true });

    const { dialog } = await openMore();

    expect(within(dialog).getByRole('link', { name: 'Empleados' })).toBeVisible();
    expect(within(dialog).queryByRole('link', { name: 'Inventario' })).not.toBeInTheDocument();
    // Ganancias no depende del plan: un administrador siempre tiene Números.
    expect(within(dialog).getByRole('link', { name: 'Números' })).toHaveAttribute('href', '/numeros');
    expect(within(dialog).queryByRole('link', { name: 'Cobros' })).not.toBeInTheDocument();
  });

  it('para ADMIN con todas las funciones muestra todas las herramientas permitidas', async () => {
    useAuthMock.mockReturnValue({ isAdmin: true });
    useFuncionesMock.mockReturnValue({
      inventario: true,
      cobros: true,
      empleadosMultiples: true,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });

    const { dialog } = await openMore();

    expect(within(dialog).getAllByRole('link').map((link) => link.textContent?.trim())).toEqual([
      'Repuestos',
      'Plan',
      'Cuenta',
      'Empleados',
      'Números',
      'Inventario',
    ]);
  });

  it('marca Más y la herramienta actual al estar en una ruta secundaria', async () => {
    useAuthMock.mockReturnValue({ isAdmin: true });
    useFuncionesMock.mockReturnValue({
      inventario: true,
      cobros: true,
      empleadosMultiples: true,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });
    renderBottomNav('/inventario');

    const trigger = screen.getByRole('button', { name: 'Más' });
    expect(trigger).toHaveAttribute('aria-current', 'page');

    const user = userEvent.setup();
    await user.click(trigger);
    expect(screen.getByRole('link', { name: 'Inventario' })).toHaveAttribute('aria-current', 'page');
  });

  it('mantiene Más y Plan activos durante el retorno de suscripción', async () => {
    renderBottomNav('/suscripcion/resultado');

    const trigger = screen.getByRole('button', { name: 'Más' });
    expect(trigger).toHaveAttribute('aria-current', 'page');

    const user = userEvent.setup();
    await user.click(trigger);
    expect(screen.getByRole('link', { name: 'Plan' })).toHaveAttribute('aria-current', 'page');
  });

  it.each([false, true])('mantiene Cuenta en Más y activa sus documentos históricos (ADMIN=%s)', async (isAdmin) => {
    useAuthMock.mockReturnValue({ isAdmin });
    const { trigger, dialog } = await openMore('/cuenta/documentos/version-historica');

    expect(trigger).toHaveAttribute('aria-current', 'page');
    expect(within(dialog).getByRole('link', { name: 'Cuenta' })).toHaveAttribute('href', '/cuenta');
    expect(within(dialog).getByRole('link', { name: 'Cuenta' })).toHaveAttribute('aria-current', 'page');
  });

  it('navega a Cuenta desde Más y cierra la bandeja', async () => {
    const { user, dialog } = await openMore();

    await user.click(within(dialog).getByRole('link', { name: 'Cuenta' }));

    expect(screen.queryByRole('dialog', { name: 'Más herramientas' })).not.toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/cuenta');
  });

  it('cierra con Escape y restaura el foco en el botón Más', async () => {
    const { user, trigger } = await openMore();

    await waitFor(() => expect(screen.getByRole('link', { name: 'Repuestos' })).toHaveFocus());
    await user.keyboard('{Escape}');

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Más herramientas' })).not.toBeInTheDocument();
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
      expect(trigger).toHaveFocus();
    });
  });

  it('cierra la bandeja y navega al seleccionar una herramienta', async () => {
    const { user, trigger, dialog } = await openMore();

    await user.click(within(dialog).getByRole('link', { name: 'Repuestos' }));

    expect(screen.queryByRole('dialog', { name: 'Más herramientas' })).not.toBeInTheDocument();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveAttribute('aria-current', 'page');
    expect(screen.getByTestId('location')).toHaveTextContent('/repuestos');
  });

  it('pide la sección al tocar un destino de la barra o de la bandeja Más', async () => {
    const { dialog } = await openMore();

    fireEvent.touchStart(within(dialog).getByRole('link', { name: 'Repuestos' }));
    expect(prefetchSection).toHaveBeenLastCalledWith(expect.anything(), '/repuestos');

    fireEvent.pointerDown(screen.getAllByRole('link', { name: /Clientes/ })[0]);
    expect(prefetchSection).toHaveBeenLastCalledWith(expect.anything(), '/clientes');
  });

  it('renderiza las cinco etiquetas con el mismo tamaño (el botón Más no hereda el 16px global)', () => {
    renderBottomNav();

    const labels = ['Inicio', 'Reparaciones', 'Clientes', 'Equipos', 'Más'].map((name) => screen.getByText(name));
    for (const label of labels) expect(label).toHaveClass('text-[11px]');
    expect(screen.getByText('Más').tagName).toBe('SPAN');
  });

  it('marca la pestaña activa con la pastilla suave detrás del ícono', () => {
    renderBottomNav('/clientes');
    const pill = screen.getByRole('link', { name: 'Clientes' }).querySelector('span');
    expect(pill).toHaveClass('bg-primary-soft');
    expect(screen.getByRole('link', { name: 'Equipos' }).querySelector('span')).not.toHaveClass('bg-primary-soft');
  });
  it('un administrador abre Dólar y precios desde Más y la bandeja se cierra', async () => {
    useAuthMock.mockReturnValue({ isAdmin: true });
    const { user, dialog } = await openMore();
    const tile = within(dialog).getByRole('button', { name: 'Dólar y precios' });
    expect(tile).toHaveClass('min-h-[76px]');
    await user.click(tile);
    expect(await screen.findByRole('dialog', { name: 'Dólar y precios' })).toBeVisible();
    expect(screen.queryByRole('dialog', { name: 'Más herramientas' })).not.toBeInTheDocument();
  });

  it('un empleado no ve Dólar y precios en Más', async () => {
    const { dialog } = await openMore();
    expect(within(dialog).queryByRole('button', { name: 'Dólar y precios' })).not.toBeInTheDocument();
  });

  describe('section change', () => {
    const goToClientes = async () => {
      renderWithProviders(<BottomNav />, {
        initialEntries: ['/dashboard'],
        routePath: '/dashboard',
        // Same shape as the app: the next page arrives as a lazy route.
        additionalRoutes: [{ path: '/clientes', lazy: async () => ({ Component: () => <><BottomNav /><p>CLIENTES</p></> }) }],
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
