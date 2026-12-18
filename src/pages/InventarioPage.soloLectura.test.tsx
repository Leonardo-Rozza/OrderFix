import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { renderWithProviders } from '../test/renderWithProviders';
import { server, API } from '../test/server';
import { authStore } from '../store/auth.store';

vi.mock('../layouts/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
const form = vi.hoisted(() => ({ opened: vi.fn() }));
vi.mock('../api/queries/suscripcion.queries', () => ({
  useFunciones: () => ({ inventario: false, soloLectura: true }),
}));
vi.mock('../components/ArticuloFormModal', () => ({
  ArticuloFormModal: ({ isOpen }: { isOpen: boolean }) => { if (isOpen) form.opened(); return null; },
}));

import { InventarioPage } from './InventarioPage';

const articulo = {
  id: 1, nombre: 'Pantalla OLED', descripcion: null, sku: 'OLED-001', precio: 8500, costo: null,
  stock: 6, stockMinimo: 2, activo: true, enUso: false, stockBajo: false,
};
const paged = (content: unknown[]) => ({ content, page: { size: 20, number: 0, totalElements: content.length, totalPages: 1 } });
const login = (role: 'ROLE_ADMIN' | 'ROLE_USER') => {
  const token = `header.${btoa(JSON.stringify({ sid: 's', auth_time: 1, iat: 1, sub: 'o@synthetic.invalid', tallerId: 1, role, exp: Math.floor(Date.now() / 1000) + 3600 }))}.signature`;
  authStore.getState().login(token, 'o@synthetic.invalid');
};
afterEach(() => authStore.getState().logout());

describe('InventarioPage sin PRO (solo lectura)', () => {
  it('muestra lo cargado con el aviso y el link a planes para el titular', async () => {
    login('ROLE_ADMIN');
    server.use(http.get(`${API}/inventario`, () => HttpResponse.json(paged([articulo]))));
    renderWithProviders(<InventarioPage />, { initialEntries: ['/inventario'] });

    expect(await screen.findByText('Pantalla OLED')).toBeVisible();
    expect(screen.queryByRole('heading', { name: /es una función PRO/ })).not.toBeInTheDocument();
    const aviso = screen.getByRole('note');
    expect(aviso).toHaveTextContent('Inventario es PRO. Podés ver lo cargado; para sumar o editar, activá PRO.');
    expect(within(aviso).getByRole('link', { name: 'Ver planes PRO' })).toHaveAttribute('href', '/planes');
  });

  it('deshabilita crear, ajustar, editar, archivar y eliminar con su motivo, y deja ver movimientos', async () => {
    login('ROLE_ADMIN');
    const user = userEvent.setup();
    server.use(http.get(`${API}/inventario`, () => HttpResponse.json(paged([articulo]))));
    renderWithProviders(<InventarioPage />, { initialEntries: ['/inventario'] });
    await screen.findByText('Pantalla OLED');

    const motivo = /Solo lectura: activá PRO para editar\./;
    for (const name of ['Nuevo artículo', 'Ajustar stock', 'Editar', 'Archivar', 'Eliminar']) {
      const boton = screen.getByRole('button', { name: new RegExp(`^${name}`) });
      expect(boton).toHaveAttribute('aria-disabled', 'true');
      expect(boton).toHaveAccessibleDescription(motivo);
    }
    expect(screen.getByRole('button', { name: /^Movimientos/ })).not.toHaveAttribute('aria-disabled');

    await user.click(screen.getByRole('button', { name: /^Nuevo artículo/ }));
    expect(form.opened).not.toHaveBeenCalled();
    // The banner already explains it: clicking the disabled button adds no second line.
    expect(screen.queryAllByRole('status')).toHaveLength(0);
    expect(screen.getAllByText(/Inventario es PRO/)).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: /^Editar/ }));
    const filas = screen.getAllByRole('status');
    expect(filas).toHaveLength(1);
    expect(filas[0]).toHaveTextContent('Solo lectura: activá PRO para editar.');
    expect(screen.getAllByText(/Inventario es PRO/)).toHaveLength(1);
  });

  it('al empleado le pide que hable con el titular y no ofrece contratar', async () => {
    login('ROLE_USER');
    server.use(http.get(`${API}/inventario`, () => HttpResponse.json(paged([articulo]))));
    renderWithProviders(<InventarioPage />, { initialEntries: ['/inventario'] });
    await screen.findByText('Pantalla OLED');

    expect(screen.getByRole('note')).toHaveTextContent('Pedile al titular que active PRO.');
    expect(screen.queryByRole('link', { name: 'Ver planes PRO' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Editar/ })).toHaveAccessibleDescription('Solo lectura: pedile al titular que active PRO.');
  });

  it('con el taller vacío explica que es PRO en lugar de invitar a cargar', async () => {
    login('ROLE_ADMIN');
    server.use(http.get(`${API}/inventario`, () => HttpResponse.json(paged([]))));
    renderWithProviders(<InventarioPage />, { initialEntries: ['/inventario'] });
    expect(await screen.findByText('No hay artículos')).toBeVisible();
    expect(screen.queryByText('Cargá tu primer artículo de inventario.')).not.toBeInTheDocument();
    expect(screen.getByText(/Con PRO podés cargar tu inventario/)).toBeVisible();
  });
});
