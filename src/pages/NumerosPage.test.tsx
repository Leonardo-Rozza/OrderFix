import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { http, HttpResponse } from 'msw';
import { renderWithProviders } from '../test/renderWithProviders';
import { server, API } from '../test/server';

const mocks = vi.hoisted(() => ({
  isAdmin: true,
  cobros: true,
  empleadosVenCaja: false,
}));

vi.mock('../store/auth.store', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../store/auth.store')>()),
  useAuth: () => ({ isAdmin: mocks.isAdmin }),
}));
vi.mock('../api/queries/perfil.queries', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/queries/perfil.queries')>()),
  usePerfilQuery: () => ({ data: { taller: { empleadosVenCajaDelDia: mocks.empleadosVenCaja } }, isPending: false, isError: false }),
}));
vi.mock('../api/queries/suscripcion.queries', () => ({
  useFunciones: () => ({ cobros: mocks.cobros, inventario: true, empleadosMultiples: true }),
}));
vi.mock('../layouts/DashboardLayout', () => ({
  DashboardLayout: ({ children, title }: { children: ReactNode; title?: string }) => (
    <div data-testid="dashboard-layout" data-title={title}>{children}</div>
  ),
}));
vi.mock('../components/DatosCobroCard', () => ({ DatosCobroCard: () => null }));

import { NumerosPage } from './NumerosPage';

const caja = { desde: '2026-11-01', hasta: '2026-11-30', totalCobrado: 0, cantidad: 0, porMetodo: {}, cobros: [] };
const ganancias = {
  mes: '2026-11', desde: '2026-11-01', hasta: '2026-11-30', enCurso: false, reparaciones: 3, total: 300000, costoRepuestos: 0,
  ganancia: 100000, sinCosto: [], anterior: null, comparacion: null, sinComparacion: 'SIN_MES_ANTERIOR', estimacionDisponible: null,
};

const serve = () => {
  const pedidos = { caja: [] as string[], ganancias: [] as string[] };
  server.use(
    http.get(`${API}/caja`, ({ request }) => { pedidos.caja.push(new URL(request.url).search); return HttpResponse.json(caja); }),
    http.get(`${API}/ganancias`, ({ request }) => { pedidos.ganancias.push(new URL(request.url).search); return HttpResponse.json(ganancias); }),
  );
  return pedidos;
};

const render = (entry: string) => renderWithProviders(<NumerosPage />, { initialEntries: [entry], routePath: '/numeros/:tab' });

describe('NumerosPage', () => {
  beforeEach(() => {
    mocks.isAdmin = true;
    mocks.cobros = true;
    mocks.empleadosVenCaja = false;
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-19T15:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('un administrador ve el título Números, un solo selector de período y las tres pestañas', async () => {
    serve();
    render('/numeros/cobros');

    expect(screen.getByTestId('dashboard-layout')).toHaveAttribute('data-title', 'Números');
    expect(screen.getByRole('heading', { level: 1, name: 'Números' })).toBeVisible();
    expect(screen.getAllByRole('button', { name: /^Período:/ })).toHaveLength(1);
    expect(screen.getByRole('tab', { name: 'Cobros' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Ganancias' })).toHaveAttribute('aria-selected', 'false');
    expect(screen.getByRole('tab', { name: 'Productos' })).toHaveAttribute('aria-selected', 'false');
    expect(await screen.findByRole('region', { name: 'Resumen de cobros' })).toBeVisible();
  });

  it('Productos usa el mismo período y tiene su propia explicación', async () => {
    serve();
    const pedidos: string[] = [];
    server.use(
      http.get(`${API}/reportes/productos`, ({ request }) => { pedidos.push(new URL(request.url).search); return HttpResponse.json({}, { status: 500 }); }),
      http.get(`${API}/reportes/reposicion`, () => HttpResponse.json({}, { status: 500 })),
    );
    render('/numeros/productos?mes=2026-11');
    expect(screen.getByRole('heading', { level: 2, name: 'Productos del período' })).toBeVisible();
    await waitFor(() => expect(pedidos).toEqual(['?desde=2026-11-01&hasta=2026-11-30']));
    await userEvent.setup().click(screen.getByRole('button', { name: '¿Qué incluye Productos?' }));
    expect(screen.getByRole('note', { name: 'Qué cuenta Productos' })).toHaveTextContent(/no suma como venta/);
  });

  it('un empleado no entra a Productos', async () => {
    mocks.isAdmin = false;
    mocks.empleadosVenCaja = true;
    serve();
    const { router } = render('/numeros/productos');
    await waitFor(() => expect(router.state.location.pathname).toBe('/numeros/cobros'));
  });

  it('el panel es el de la pestaña activa y se nombra por ella', async () => {
    serve();
    render('/numeros/ganancias?mes=2026-11');
    const panel = screen.getByRole('tabpanel', { name: 'Ganancias' });
    expect(await within(panel).findByRole('region', { name: 'Resumen del mes' })).toBeVisible();
  });

  it('explica Números y, aparte, la pestaña en la que estás', async () => {
    serve();
    const user = userEvent.setup();
    render('/numeros/cobros');
    await user.click(screen.getByRole('button', { name: '¿Qué incluye?' }));
    const nota = screen.getByRole('note', { name: 'Qué muestra Números' });
    expect(nota).toHaveTextContent(/Cobros/);
    expect(nota).toHaveTextContent(/Ganancias/);
    expect(nota).toHaveTextContent(/se hayan cobrado o no/);
    expect(nota).not.toHaveTextContent(/plata/i);
    expect(screen.getByRole('button', { name: '¿Qué incluye Cobros?' })).toBeVisible();
  });

  it('por defecto muestra el mes en curso en las dos pestañas: Cobros pide el mes hasta hoy y Ganancias pide el mes', async () => {
    const pedidos = serve();
    const { router } = render('/numeros/cobros');
    expect(await screen.findByRole('heading', { name: 'Diciembre 2026' })).toBeVisible();
    await waitFor(() => expect(pedidos.caja).toEqual(['?desde=2026-12-01&hasta=2026-12-19']));

    await userEvent.setup().click(screen.getByRole('tab', { name: 'Ganancias' }));
    await waitFor(() => expect(new Set(pedidos.ganancias)).toEqual(new Set(['?mes=2026-12'])));
    expect(router.state.location.pathname).toBe('/numeros/ganancias');
    expect(screen.getByRole('heading', { name: 'Diciembre 2026' })).toBeVisible();
  });

  it('el período elegido en una pestaña sigue en la otra, tanto en la URL como en los datos', async () => {
    const pedidos = serve();
    const user = userEvent.setup();
    const { router } = render('/numeros/cobros');
    await user.click(screen.getByRole('button', { name: /^Mes anterior/ }));
    expect(router.state.location.search).toBe('?mes=2026-11');
    await waitFor(() => expect(pedidos.caja).toContain('?desde=2026-11-01&hasta=2026-11-30'));

    await user.click(screen.getByRole('tab', { name: 'Ganancias' }));
    expect(router.state.location.pathname).toBe('/numeros/ganancias');
    expect(router.state.location.search).toBe('?mes=2026-11');
    expect(await screen.findByRole('heading', { name: 'Noviembre 2026' })).toBeVisible();
    await waitFor(() => expect(pedidos.ganancias).toContain('?mes=2026-11'));
  });

  it('un rango elegido se traduce igual para Cobros (desde y hasta) y para Ganancias', async () => {
    const pedidos = serve();
    const user = userEvent.setup();
    render('/numeros/cobros?desde=2026-11-03&hasta=2026-11-20');
    await waitFor(() => expect(pedidos.caja).toEqual(['?desde=2026-11-03&hasta=2026-11-20']));
    await user.click(screen.getByRole('tab', { name: 'Ganancias' }));
    await waitFor(() => expect(new Set(pedidos.ganancias)).toEqual(new Set(['?desde=2026-11-03&hasta=2026-11-20'])));
  });

  it('un período que la API rechaza se explica en Cobros y no ofrece reintentar', async () => {
    server.use(http.get(`${API}/caja`, () => HttpResponse.json({ code: 'RANGO_MUY_LARGO', message: 'x' }, { status: 400 })));
    render('/numeros/cobros?desde=2024-01-01&hasta=2026-11-20');
    const mensajes = await screen.findAllByText('El período puede tener hasta 366 días (un año). Elegí uno más corto.');
    expect(mensajes.length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument();
  });

  describe('tarjetas con las cifras del período', () => {
    it('las pestañas muestran Cobrado, Total trabajado y Ganancia del mismo período', async () => {
      server.use(
        http.get(`${API}/caja`, () => HttpResponse.json({ ...caja, totalCobrado: 250000 })),
        http.get(`${API}/ganancias`, () => HttpResponse.json(ganancias)),
      );
      render('/numeros/cobros?mes=2026-11');

      const cobros = screen.getByRole('tab', { name: 'Cobros' });
      await waitFor(() => expect(cobros).toHaveAccessibleDescription(/Cobrado.*250\.000/));
      const gan = screen.getByRole('tab', { name: 'Ganancias' });
      await waitFor(() => expect(gan).toHaveAccessibleDescription(/Total trabajado.*300\.000.*Ganancia.*100\.000/));
    });

    it('no repite los totales en el cuerpo de la pestaña', async () => {
      serve();
      render('/numeros/cobros?mes=2026-11');
      await screen.findByRole('region', { name: 'Resumen de cobros' });
      expect(screen.queryByText('Cobrado en el período')).not.toBeInTheDocument();
    });

    it('explica la diferencia entre cobrado y trabajado', async () => {
      serve();
      render('/numeros/ganancias');
      expect(await screen.findByText(
        'Cobrado es lo que entró en el período; Total trabajado son las reparaciones entregadas, se hayan cobrado o no. Las ventas de mostrador van aparte: su ganancia en Ganancias y el detalle en Productos.',
      )).toBeVisible();
    });

    it('con un rango piden los datos de ese rango y al cambiar de tarjeta lo conservan', async () => {
      const pedidos = serve();
      const { router } = render('/numeros/ganancias?desde=2026-11-03&hasta=2026-11-20');
      await waitFor(() => expect(pedidos.caja).toEqual(['?desde=2026-11-03&hasta=2026-11-20']));
      await userEvent.setup().click(screen.getByRole('tab', { name: 'Cobros' }));
      expect(router.state.location.pathname).toBe('/numeros/cobros');
      expect(router.state.location.search).toBe('?desde=2026-11-03&hasta=2026-11-20');
    });

    it('sin PRO no pide la caja y la tarjeta de Cobros lo dice', async () => {
      mocks.cobros = false;
      const pedidos = serve();
      render('/numeros/ganancias');
      expect(screen.getByRole('tab', { name: 'Cobros' })).toHaveAccessibleDescription(/Plan PRO/);
      await waitFor(() => expect(screen.getByRole('tab', { name: 'Ganancias' })).toHaveAccessibleDescription(/300\.000/));
      expect(pedidos.caja).toEqual([]);
    });

    it('si falla una consulta muestra un guion y no un importe inventado', async () => {
      server.use(
        http.get(`${API}/caja`, () => new HttpResponse(null, { status: 503 })),
        http.get(`${API}/ganancias`, () => HttpResponse.json(ganancias)),
      );
      render('/numeros/ganancias');
      await waitFor(() => expect(screen.getByRole('tab', { name: 'Cobros' })).toHaveAccessibleDescription(/Cobrado.*—/));
    });

    it('el título del panel y su "¿Qué incluye?" nombran la pestaña activa', async () => {
      serve();
      render('/numeros/ganancias');
      const panel = screen.getByRole('tabpanel', { name: 'Ganancias' });
      expect(within(panel).getByRole('heading', { name: 'Ganancias del período' })).toBeVisible();
      expect(within(panel).getByRole('button', { name: '¿Qué incluye Ganancias?' })).toBeVisible();
    });
  });

  describe('rutas', () => {
    it('sin pestaña o con una que no existe abre Cobros y conserva la query', async () => {
      serve();
      const { router } = render('/numeros/otra?mes=2026-11');
      await waitFor(() => expect(router.state.location.pathname).toBe('/numeros/cobros'));
      expect(router.state.location.search).toBe('?mes=2026-11');
      expect(router.state.historyAction).toBe('REPLACE');
    });

    it('un administrador sin PRO cae en Ganancias, que no depende del plan', async () => {
      mocks.cobros = false;
      serve();
      const { router } = render('/numeros/otra');
      await waitFor(() => expect(router.state.location.pathname).toBe('/numeros/ganancias'));
    });

    it('un administrador sin PRO que abre Cobros ve el bloqueo del plan dentro de la pestaña', async () => {
      mocks.cobros = false;
      serve();
      render('/numeros/cobros');
      expect(screen.getByRole('heading', { name: 'Cobros es una función PRO' })).toBeVisible();
      expect(screen.getByRole('tab', { name: 'Ganancias' })).toBeVisible();
    });
  });

  describe('empleados', () => {
    beforeEach(() => {
      mocks.isAdmin = false;
      mocks.empleadosVenCaja = true;
    });

    it('ven solo Cobros: sin pestañas, sin selector de período y sin nada de Ganancias', async () => {
      const pedidos = serve();
      render('/numeros/cobros');
      expect(await screen.findByText('Cobrado hoy')).toBeVisible();
      expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /^Período:/ })).not.toBeInTheDocument();
      expect(screen.queryByText(/Ganancias/)).not.toBeInTheDocument();
      expect(pedidos.caja).toEqual(['']);
      expect(pedidos.ganancias).toEqual([]);
    });

    it('no ven el resumen del período', async () => {
      serve();
      render('/numeros/cobros');
      await screen.findByText('Cobrado hoy');
      expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    });

    it('si abren la ruta de Ganancias vuelven a Cobros', async () => {
      const pedidos = serve();
      const { router } = render('/numeros/ganancias');
      await waitFor(() => expect(router.state.location.pathname).toBe('/numeros/cobros'));
      expect(pedidos.ganancias).toEqual([]);
    });
  });
});
