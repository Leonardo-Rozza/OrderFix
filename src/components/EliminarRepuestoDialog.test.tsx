import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authStore } from '../store/auth.store';
import { server, API } from '../test/server';
import { renderWithProviders } from '../test/renderWithProviders';
import { EliminarRepuestoDialog } from './EliminarRepuestoDialog';
import type { Repuesto } from '../types';

const suscripcion = (inventario: boolean) =>
  http.get(`${API}/suscripcion`, () => HttpResponse.json({
    plan: inventario ? 'PRO' : 'FREE',
    estado: 'ACTIVA',
    reparacionesEsteMes: 0,
    limiteReparacionesMes: null,
    funciones: { inventario, cobros: inventario, empleadosMultiples: inventario },
  }));

const renderDialog = (repuesto: Partial<Repuesto>) =>
  renderWithProviders(
    <EliminarRepuestoDialog repuesto={repuesto as Repuesto} loading={false} onConfirm={vi.fn()} onClose={vi.fn()} />,
  );

beforeEach(() => {
  const token = `header.${btoa(JSON.stringify({ sid: 's', auth_time: 1, iat: 1, sub: 'o@synthetic.invalid', tallerId: 1, role: 'ROLE_ADMIN', exp: Math.floor(Date.now() / 1000) + 3600 }))}.signature`;
  authStore.getState().login(token, 'o@synthetic.invalid');
});

describe('EliminarRepuestoDialog', () => {
  it('un repuesto cargado a mano sólo pide confirmar', () => {
    server.use(suscripcion(true));
    renderDialog({ id: 1, nombre: 'Cable', articuloId: null });

    expect(screen.getByRole('dialog', { name: 'Eliminar repuesto' })).toHaveTextContent('¿Seguro que querés eliminar "Cable"? Esta acción no se puede deshacer.');
    expect(screen.queryByText(/vuelven al stock|vuelve al stock/)).not.toBeInTheDocument();
  });

  it('uno del inventario dice cuántas unidades vuelven y a qué artículo', async () => {
    server.use(
      suscripcion(true),
      http.get(`${API}/inventario/9`, () => HttpResponse.json({ id: 9, nombre: 'Módulo OLED', stock: 3 })),
    );
    renderDialog({ id: 1, nombre: 'Pantalla', articuloId: 9, cantidad: 2 });

    expect(await screen.findByText(/Las 2 unidades vuelven al stock de Módulo OLED\./)).toBeVisible();
    expect(screen.getByRole('dialog')).toHaveTextContent('Esta acción no se puede deshacer.');
  });

  it('una sola unidad va en singular', async () => {
    server.use(
      suscripcion(true),
      http.get(`${API}/inventario/9`, () => HttpResponse.json({ id: 9, nombre: 'Módulo OLED', stock: 3 })),
    );
    renderDialog({ id: 1, nombre: 'Pantalla', articuloId: 9, cantidad: 1 });

    expect(await screen.findByText(/La unidad vuelve al stock de Módulo OLED\./)).toBeVisible();
  });

  it('si no puede leer el artículo igual avisa que el stock vuelve', () => {
    server.use(suscripcion(false));
    renderDialog({ id: 1, nombre: 'Pantalla', articuloId: 9, cantidad: 2 });

    expect(screen.getByText(/Las 2 unidades vuelven al stock del artículo del inventario\./)).toBeVisible();
  });
});
