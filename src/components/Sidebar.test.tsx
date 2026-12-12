import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { createTestQueryClient } from '../test/renderWithProviders';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Sidebar } from './Sidebar';
import { prefetchSection } from '../router/prefetch';
import type { Suscripcion } from '../types';

const mocks = vi.hoisted(() => ({
  isAdmin: false,
  subscriptionError: false,
  suscripcion: {
    plan: 'PRO',
    reparacionesEsteMes: 0,
    limiteReparacionesMes: null as number | null,
    ofertaPro: { precioMensual: 456.78, moneda: 'ARS', contratacionDisponible: true } as Suscripcion['ofertaPro'],
  },
  funciones: {
    inventario: false,
    cobros: false,
    empleadosMultiples: false,
  },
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
  useAuth: () => ({ isAdmin: mocks.isAdmin }),
}));

vi.mock('../api/queries/suscripcion.queries', () => ({
  useFunciones: () => mocks.funciones,
  useSuscripcionQuery: () => ({
    data: mocks.suscripcion,
    isError: mocks.subscriptionError,
  }),
}));

vi.mock('../router/prefetch', () => ({ prefetchSection: vi.fn() }));

vi.mock('../hooks/useSessionIdentity', () => ({
  useSessionIdentity: () => mocks.identity,
}));

const renderSidebar = (path = '/dashboard') => render(
  <QueryClientProvider client={createTestQueryClient()}>
    <MemoryRouter initialEntries={[path]}>
      <Sidebar />
    </MemoryRouter>
  </QueryClientProvider>,
);

describe('Sidebar — identidad del taller', () => {
  beforeEach(() => {
    mocks.isAdmin = false;
    mocks.subscriptionError = false;
    Object.assign(mocks.suscripcion, {
      plan: 'PRO',
      reparacionesEsteMes: 0,
      limiteReparacionesMes: null,
      ofertaPro: { precioMensual: 456.78, moneda: 'ARS', contratacionDisponible: true },
    });
    Object.assign(mocks.funciones, {
      inventario: false,
      cobros: false,
      empleadosMultiples: false,
    });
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
    mocks.identity.refetch.mockReset();
  });

  it('jerarquiza OrdenFix → taller y muestra usuario, rol, email e iniciales reales', () => {
    renderSidebar();

    expect(screen.getByRole('link', {
      name: 'OrdenFix — Taller CelExpress — Ir al inicio',
    })).toBeVisible();
    expect(screen.getByText('CelExpress')).toHaveAccessibleName('Taller: CelExpress');
    expect(screen.getByText('Juan Pérez')).toHaveAttribute('title', 'Juan Pérez');
    expect(screen.getByText('Empleado')).toBeVisible();
    expect(screen.getByText('juan@celexpress.com')).toHaveAttribute('title', 'juan@celexpress.com');
    expect(screen.getByText('JP')).toBeInTheDocument();
  });

  it('conserva el nombre completo del taller accesible aunque se trunque', () => {
    const tallerLargo = 'Servicio Técnico Integral del Centro y Sucursales Asociadas';
    mocks.identity.taller = tallerLargo;

    renderSidebar();

    const taller = screen.getByTitle(tallerLargo);
    expect(taller).toHaveClass('truncate');
    expect(taller).toHaveAccessibleName(`Taller: ${tallerLargo}`);
    expect(screen.getByRole('link', {
      name: `OrdenFix — Taller ${tallerLargo} — Ir al inicio`,
    })).toBeVisible();
  });

  it('muestra skeleton local durante la carga sin reemplazar la navegación', () => {
    mocks.identity.isLoading = true;

    renderSidebar();

    expect(screen.getByRole('navigation', { name: 'Principal' })).toBeVisible();
    expect(screen.getByRole('link', {
      name: 'OrdenFix — Cargando taller — Ir al inicio',
    })).toBeVisible();
    expect(screen.getByRole('status', { name: 'Cargando taller' })).toBeVisible();
    expect(screen.getByRole('status', { name: 'Cargando identidad de usuario' })).toBeVisible();
  });

  it('muestra Cobros en el sidebar y conserva el destino técnico /caja', () => {
    mocks.funciones.cobros = true;

    renderSidebar();

    expect(screen.getByRole('link', { name: 'Cobros' })).toHaveAttribute('href', '/caja');
    expect(screen.queryByRole('link', { name: 'Caja' })).not.toBeInTheDocument();
  });

  it('mantiene Cuenta visible para empleados sin funciones de pago y activa en subrutas', () => {
    renderSidebar('/cuenta/documentos/version-historica');

    expect(screen.getByRole('link', { name: 'Cuenta' })).toHaveAttribute('href', '/cuenta');
    expect(screen.getByRole('link', { name: 'Cuenta' })).toHaveAttribute('aria-current', 'page');
  });

  it('mantiene el fallback visible y permite reintentar cuando falla el perfil', () => {
    Object.assign(mocks.identity, {
      nombre: 'fallback@taller.com',
      taller: 'Mi taller',
      email: 'fallback@taller.com',
      iniciales: 'F',
      isError: true,
    });

    renderSidebar();

    expect(screen.getByText('fallback@taller.com')).toBeVisible();
    const retry = screen.getByRole('button', { name: 'Reintentar perfil' });
    expect(retry).toHaveClass('min-h-11');
    fireEvent.click(retry);
    expect(mocks.identity.refetch).toHaveBeenCalledOnce();
  });

  it.each([
    { caso: 'titular con contratación disponible', admin: true, disponible: true, error: false, oferta: true, label: 'Ver opciones PRO →' },
    { caso: 'empleado', admin: false, disponible: true, error: false, oferta: true, label: 'Ver plan del taller →' },
    { caso: 'contratación apagada', admin: true, disponible: false, error: false, oferta: true, label: 'Ver plan del taller →' },
    { caso: 'oferta ausente', admin: true, disponible: true, error: false, oferta: false, label: 'Ver plan del taller →' },
    { caso: 'error con datos anteriores', admin: true, disponible: true, error: true, oferta: true, label: 'Ver plan del taller →' },
  ])('ajusta el acceso al plan para $caso sin perder el consumo', ({ admin, disponible, error, oferta, label }) => {
    mocks.isAdmin = admin;
    mocks.subscriptionError = error;
    Object.assign(mocks.suscripcion, {
      plan: 'FREE',
      reparacionesEsteMes: 7,
      limiteReparacionesMes: 25,
      ofertaPro: oferta ? { precioMensual: 456.78, moneda: 'ARS', contratacionDisponible: disponible } : undefined,
    });
    renderSidebar();

    expect(screen.getByText('7/25')).toBeVisible();
    expect(screen.getByRole('link', { name: new RegExp(label) })).toHaveAttribute('href', '/planes');
    expect(screen.queryByText('Pasar a PRO →')).not.toBeInTheDocument();
  });

  it('pide la sección al enfocar o tocar un link del menú sin cambiar su destino', () => {
    renderSidebar();
    const clientes = screen.getByRole('link', { name: /Clientes/ });

    fireEvent.focus(clientes);
    expect(prefetchSection).toHaveBeenLastCalledWith(expect.anything(), '/clientes');

    fireEvent.pointerDown(screen.getByRole('link', { name: /Equipos/ }));
    expect(prefetchSection).toHaveBeenLastCalledWith(expect.anything(), '/equipos');
    expect(clientes).toHaveAttribute('href', '/clientes');
  });
});
