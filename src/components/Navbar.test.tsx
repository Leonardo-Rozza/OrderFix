import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Navbar } from './Navbar';

const mocks = vi.hoisted(() => ({
  logout: vi.fn(),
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
  useAuth: () => ({ logout: mocks.logout }),
}));

vi.mock('../hooks/useSessionIdentity', () => ({
  useSessionIdentity: () => mocks.identity,
}));

vi.mock('./ThemeToggle', () => ({
  ThemeToggle: ({ className }: { className?: string }) => (
    <button type="button" aria-label="Activar modo oscuro" className={className} />
  ),
}));

const renderNavbar = (props: React.ComponentProps<typeof Navbar> = {}) => render(
  <MemoryRouter initialEntries={['/dashboard']}>
    <Navbar {...props} />
  </MemoryRouter>,
);

describe('Navbar — identidad del taller', () => {
  beforeEach(() => {
    Object.assign(mocks.identity, {
      nombre: 'Juan Pérez',
      nombreSaludo: 'Juan Pérez',
      taller: 'CelExpress',
      email: 'juan@celexpress.com',
      rolVisible: 'Empleado',
      iniciales: 'JP',
      isLoading: false,
      isError: false,
    });
    mocks.logout.mockReset();
    mocks.identity.refetch.mockReset();
  });

  it('muestra marca y taller en la cabecera mobile, sin la identidad de escritorio', () => {
    renderNavbar();

    expect(screen.getByRole('link', {
      name: 'OrdenFix — Taller CelExpress — Ir al inicio',
    })).toBeVisible();
    expect(screen.getByText('CelExpress')).toHaveAccessibleName('Taller: CelExpress');
    expect(screen.queryByText('Juan Pérez')).not.toBeInTheDocument();
    expect(screen.queryByText('Empleado')).not.toBeInTheDocument();
    expect(screen.queryByText('JP')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });

  it('trunca visualmente un taller largo y conserva su valor completo accesible', () => {
    const tallerLargo = 'Servicio Técnico Integral del Centro y Sucursales Asociadas';
    mocks.identity.taller = tallerLargo;

    renderNavbar();

    const taller = screen.getByTitle(tallerLargo);
    expect(taller).toHaveClass('truncate');
    expect(taller).toHaveAccessibleName(`Taller: ${tallerLargo}`);
    expect(screen.getByRole('link', {
      name: `OrdenFix — Taller ${tallerLargo} — Ir al inicio`,
    })).toBeVisible();
  });

  it('usa skeletons locales mientras carga la identidad', () => {
    mocks.identity.isLoading = true;

    renderNavbar();

    expect(screen.getByRole('link', {
      name: 'OrdenFix — Cargando taller — Ir al inicio',
    })).toBeVisible();
    expect(screen.getByRole('status', { name: 'Cargando taller' })).toBeVisible();
  });

  it('permite reintentar en mobile y mantiene objetivos táctiles de 44 px', () => {
    mocks.identity.isError = true;

    renderNavbar();

    const retry = screen.getByRole('button', { name: 'Reintentar perfil' });
    expect(retry).toHaveClass('h-11', 'w-11');
    expect(screen.getByRole('button', { name: 'Activar modo oscuro' })).toHaveClass('h-11', 'w-11');
    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toHaveClass('h-11', 'w-11');

    fireEvent.click(retry);
    expect(mocks.identity.refetch).toHaveBeenCalledOnce();
  });

  it('es solo mobile: se oculta desde lg, donde manda TopBar', () => {
    renderNavbar();
    expect(screen.getByRole('banner')).toHaveClass('lg:hidden');
  });

  it('conserva el cierre de sesión y vuelve a /login', () => {
    renderNavbar();

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    expect(mocks.logout).toHaveBeenCalledOnce();
  });

  it('ofrece "+" Nueva reparación de 44 px junto al tema y al cierre de sesión', () => {
    renderNavbar();

    const plus = screen.getByRole('button', { name: 'Nueva reparación' });
    expect(plus).toHaveAttribute('title', 'Nueva reparación');
    expect(plus).toHaveClass('h-11', 'w-11');
    expect(screen.getByRole('button', { name: 'Activar modo oscuro' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeVisible();
  });

  it.each([
    ['restricted', { restricted: true }],
    ['previewMode', { previewMode: true }],
    ['accountMode', { accountMode: true }],
  ] as [string, React.ComponentProps<typeof Navbar>][])('oculta "+" en %s', (_n, props) => {
    renderNavbar(props);
    expect(screen.queryByRole('button', { name: 'Nueva reparación' })).not.toBeInTheDocument();
  });
});
