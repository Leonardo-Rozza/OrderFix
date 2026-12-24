import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { http, HttpResponse } from 'msw';
import { renderWithProviders } from '../test/renderWithProviders';
import { server, API } from '../test/server';

const mocks = vi.hoisted(() => ({
  cobrosHabilitado: true,
  isAdmin: true,
  perfil: {
    data: { taller: { empleadosVenCajaDelDia: false } } as unknown,
    isPending: false,
    isError: false,
  },
}));

vi.mock('../store/auth.store', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../store/auth.store')>()),
  useAuth: () => ({ isAdmin: mocks.isAdmin }),
}));

vi.mock('../api/queries/perfil.queries', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/queries/perfil.queries')>()),
  usePerfilQuery: () => mocks.perfil,
}));

vi.mock('../layouts/DashboardLayout', () => ({
  DashboardLayout: ({ children, title }: { children: ReactNode; title?: string }) => (
    <div data-testid="dashboard-layout" data-title={title}>{children}</div>
  ),
}));

vi.mock('../api/queries/suscripcion.queries', () => ({
  useFunciones: () => ({
    cobros: mocks.cobrosHabilitado,
    inventario: true,
    empleadosMultiples: true,
  }),
}));

vi.mock('../components/DatosCobroCard', () => ({ DatosCobroCard: () => null }));

import { NumerosPage } from './NumerosPage';

const cajaVacia = {
  desde: '2026-08-13',
  hasta: '2026-08-13',
  totalCobrado: 0,
  cantidad: 0,
  porMetodo: {},
  cobros: [],
};

const renderUI = (initialEntries: string[] = ['/numeros/cobros']) => renderWithProviders(
  <NumerosPage />,
  { initialEntries, routePath: '/numeros/:tab' },
);

describe('NumerosPage Cobros — rango de fechas', () => {
  beforeEach(() => {
    mocks.cobrosHabilitado = true;
    mocks.isAdmin = true;
    mocks.perfil.data = { taller: { empleadosVenCajaDelDia: false } };
    mocks.perfil.isPending = false;
    mocks.perfil.isError = false;
    // El calendario no deja elegir días futuros: el reloj queda después de las fechas de estos tests.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-19T15:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('presenta Cobros como registro manual sin semántica bancaria o contable', async () => {
    server.use(http.get(`${API}/caja`, () => HttpResponse.json(cajaVacia)));

    renderUI();

    expect(screen.getByTestId('dashboard-layout')).toHaveAttribute('data-title', 'Números');
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: '¿Qué incluye Cobros?' }));
    const alcance = screen.getByRole('note', { name: 'Qué muestra Cobros' });
    expect(alcance).toHaveTextContent(/registrados manualmente.*período seleccionado/i);
    expect(alcance).toHaveTextContent(/no es un balance contable/i);
    expect(alcance).toHaveTextContent(/cuenta bancaria o billetera/i);
    expect(alcance).toHaveTextContent(/no.*acreditaciones reales/i);
    expect(alcance).toHaveTextContent(/cuánto salió y la diferencia.*no descuenta comisiones/i);
    expect(alcance).toHaveTextContent(/efectivo.*registre el taller/i);
    const resumen = screen.getByRole('region', { name: 'Resumen de cobros' });
    // El total del período es la cifra de la tarjeta Cobros: el cuerpo trae solo la cantidad, las fechas y el detalle.
    expect(await within(resumen).findByText(/^0 cobros · /)).toBeVisible();
    expect(within(resumen).getByText('Por método')).toBeVisible();
    expect(screen.queryByText('Cobrado en el período')).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Cobros registrados' })).toBeVisible();
  });

  it('mantiene el gate PRO con la semántica Cobros y sin prometer un recibo imprimible', () => {
    mocks.cobrosHabilitado = false;

    renderUI();

    expect(screen.getByTestId('dashboard-layout')).toHaveAttribute('data-title', 'Números');
    expect(screen.getByRole('heading', { name: 'Cobros es una función PRO' })).toBeVisible();
    expect(screen.getByText(/registro manual de cobros por período/i)).toBeVisible();
    expect(screen.getByText(/datos para cobrar/i)).toBeVisible();
    expect(screen.getByText(/resumen digital de cada reparación/i)).toBeVisible();
    expect(screen.queryByText(/caja por período|recibo imprimible/i)).not.toBeInTheDocument();
  });

  it('restaura un rango desde un deep link y lo usa en la consulta', async () => {
    const requests: string[] = [];
    server.use(
      http.get(`${API}/caja`, ({ request }) => {
        requests.push(request.url);
        return HttpResponse.json(cajaVacia);
      }),
    );

    const { router } = renderUI(['/numeros/cobros?desde=2026-08-01&hasta=2026-08-15&externo=1']);

    expect(screen.getByRole('button', { name: 'Período: 1 ago – 15 ago 2026' })).toBeVisible();
    expect(screen.queryByLabelText('Desde')).not.toBeInTheDocument();
    await waitFor(() => expect(requests).toHaveLength(1));
    const requestParams = new URL(requests[0]).searchParams;
    expect(requestParams.get('desde')).toBe('2026-08-01');
    expect(requestParams.get('hasta')).toBe('2026-08-15');
    expect(new URLSearchParams(router.state.location.search).get('externo')).toBe('1');
  });

  it('canonicaliza fechas inválidas con REPLACE y preserva parámetros desconocidos', async () => {
    const requests: string[] = [];
    server.use(
      http.get(`${API}/caja`, ({ request }) => {
        requests.push(request.url);
        return HttpResponse.json(cajaVacia);
      }),
    );

    const { router } = renderUI(['/numeros/cobros?desde=2026-02-30&hasta=fecha&externo=1']);

    expect(screen.getByRole('button', { name: 'Período: Elegí las fechas' })).toBeVisible();
    await waitFor(() => expect(router.state.location.search).toBe('?externo=1'));
    expect(router.state.historyAction).toBe('REPLACE');
    await waitFor(() => expect(requests).toHaveLength(1));
    // Sin fechas válidas en la URL vale el mes en curso, hasta hoy.
    const requestParams = new URL(requests[0]).searchParams;
    expect(requestParams.get('desde')).toBe('2026-12-01');
    expect(requestParams.get('hasta')).toBe('2026-12-19');
  });

  it('elegir un rango en el calendario crea una entrada PUSH, lo consulta y Atrás lo restaura', async () => {
    const requests: string[] = [];
    server.use(http.get(`${API}/caja`, ({ request }) => {
      requests.push(request.url);
      return HttpResponse.json(cajaVacia);
    }));
    const user = userEvent.setup();
    const { router } = renderUI(['/numeros/cobros?externo=1']);

    await user.click(screen.getByRole('button', { name: 'Período: Elegí las fechas' }));
    await user.click(screen.getByRole('button', { name: /^lunes, 2 de noviembre de 2026/ }));
    expect(screen.getByText('Elegí el día final')).toBeVisible();
    await user.click(screen.getByRole('button', { name: /^lunes, 16 de noviembre de 2026/ }));
    await user.click(screen.getByRole('button', { name: 'Aplicar' }));

    expect(router.state.location.search).toBe('?externo=1&desde=2026-11-02&hasta=2026-11-16');
    expect(router.state.historyAction).toBe('PUSH');
    expect(screen.getByRole('button', { name: 'Período: 2 nov – 16 nov 2026' })).toBeVisible();
    await waitFor(() => expect(requests.some((url) => {
      const params = new URL(url).searchParams;
      return params.get('desde') === '2026-11-02' && params.get('hasta') === '2026-11-16';
    })).toBe(true));

    await act(async () => { await router.navigate(-1); });
    expect(screen.getByRole('button', { name: 'Período: Elegí las fechas' })).toBeVisible();
    await act(async () => { await router.navigate(1); });
    expect(screen.getByRole('button', { name: 'Período: 2 nov – 16 nov 2026' })).toBeVisible();
  });

  it('cancelar el calendario no toca la URL ni consulta de nuevo', async () => {
    const requests: string[] = [];
    server.use(http.get(`${API}/caja`, ({ request }) => {
      requests.push(request.url);
      return HttpResponse.json(cajaVacia);
    }));
    const user = userEvent.setup();
    const { router } = renderUI(['/numeros/cobros?desde=2026-08-01&hasta=2026-08-15&externo=1']);
    await screen.findByText('No hay cobros en el período');

    await user.click(screen.getByRole('button', { name: /Período:/ }));
    await user.click(screen.getByRole('button', { name: /^lunes, 17 de agosto de 2026/ }));
    await user.keyboard('{Escape}');

    expect(router.state.location.search).toBe('?desde=2026-08-01&hasta=2026-08-15&externo=1');
    expect(requests).toHaveLength(1);
  });

  it('mantiene visible un rango ISO invertido de un link, no lo consulta y retoma al corregirlo', async () => {
    const requests: string[] = [];
    server.use(
      http.get(`${API}/caja`, ({ request }) => {
        requests.push(request.url);
        return HttpResponse.json(cajaVacia);
      }),
    );
    const user = userEvent.setup();

    const { router } = renderUI(['/numeros/cobros?desde=2026-08-20&hasta=2026-08-10&externo=1']);

    expect(await screen.findByRole('alert')).toHaveTextContent(/no puede ser posterior/i);
    expect(requests).toHaveLength(0);
    expect(router.state.location.search).toContain('desde=2026-08-20');
    expect(router.state.location.search).toContain('hasta=2026-08-10');

    await user.click(screen.getByRole('button', { name: /Período:/ }));
    await user.click(screen.getByRole('button', { name: /^jueves, 20 de agosto de 2026/ }));
    await user.click(screen.getByRole('button', { name: /^martes, 25 de agosto de 2026/ }));
    await user.click(screen.getByRole('button', { name: 'Aplicar' }));

    await waitFor(() => expect(requests.some((url) => {
      const params = new URL(url).searchParams;
      return params.get('desde') === '2026-08-20' && params.get('hasta') === '2026-08-25';
    })).toBe(true));
    expect(router.state.historyAction).toBe('PUSH');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('Volver al mes cambia el rango por su mes en un solo PUSH y preserva parámetros desconocidos', async () => {
    server.use(http.get(`${API}/caja`, () => HttpResponse.json(cajaVacia)));
    const { router } = renderUI(['/numeros/cobros?desde=2026-08-01&hasta=2026-08-15&externo=1']);

    fireEvent.click(screen.getByRole('button', { name: 'Volver al mes' }));

    await waitFor(() => expect(router.state.location.search).toBe('?externo=1&mes=2026-08'));
    expect(router.state.historyAction).toBe('PUSH');
    expect(screen.getByRole('button', { name: 'Período: Elegí las fechas' })).toBeVisible();

    await act(async () => { await router.navigate(-1); });
    expect(screen.getByRole('button', { name: 'Período: 1 ago – 15 ago 2026' })).toBeVisible();
  });

  it('Limpiar en el calendario también quita el rango de la URL', async () => {
    server.use(http.get(`${API}/caja`, () => HttpResponse.json(cajaVacia)));
    const user = userEvent.setup();
    const { router } = renderUI(['/numeros/cobros?desde=2026-08-01&hasta=2026-08-15&externo=1']);

    await user.click(screen.getByRole('button', { name: /Período:/ }));
    await user.click(screen.getByRole('button', { name: 'Limpiar' }));

    await waitFor(() => expect(router.state.location.search).toBe('?externo=1&mes=2026-08'));
    expect(router.state.historyAction).toBe('PUSH');
  });

  it('no presenta importes ni vacíos mientras el resumen sigue cargando', async () => {
    let releaseRequest: () => void = () => undefined;
    const pendingResponse = new Promise<void>((resolve) => {
      releaseRequest = resolve;
    });
    server.use(
      http.get(`${API}/caja`, async () => {
        await pendingResponse;
        return HttpResponse.json({
          desde: '2026-08-20',
          hasta: '2026-08-20',
          totalCobrado: 0,
          cantidad: 0,
          porMetodo: {},
          cobros: [],
        });
      }),
    );

    renderUI();

    const resumen = screen.getByRole('region', { name: 'Resumen de cobros' });
    const movimientos = screen.getByRole('region', { name: 'Cobros registrados' });
    expect(resumen).toHaveAttribute('aria-busy', 'true');
    expect(movimientos).toHaveAttribute('aria-busy', 'true');
    expect(within(resumen).queryByText(/\$|0/)).not.toBeInTheDocument();
    expect(within(movimientos).queryByText('No hay cobros en el período')).not.toBeInTheDocument();

    releaseRequest();
    expect(await within(movimientos).findByText('No hay cobros en el período')).toBeInTheDocument();
  });

  it('reemplaza los totales desconocidos por error y permite reintentar', async () => {
    let requests = 0;
    server.use(
      http.get(`${API}/caja`, () => {
        requests += 1;
        if (requests === 1) return new HttpResponse(null, { status: 503 });
        return HttpResponse.json({
          desde: '2026-08-20',
          hasta: '2026-08-20',
          totalCobrado: 2500,
          cantidad: 1,
          porMetodo: { EFECTIVO: 2500 },
          cobros: [],
        });
      }),
    );

    renderUI();

    const resumen = screen.getByRole('region', { name: 'Resumen de cobros' });
    expect(await within(resumen).findByText('No pudimos cargar el resumen de cobros.')).toBeInTheDocument();
    expect(within(resumen).queryByText(/\$|0/)).not.toBeInTheDocument();

    fireEvent.click(within(resumen).getByRole('button', { name: 'Reintentar' }));

    expect((await within(resumen).findAllByText(/2\.500/)).length).toBeGreaterThan(0);
    expect(requests).toBe(2);
  });

  it('muestra la referencia separada de la observación del cobro', async () => {
    server.use(
      http.get(`${API}/caja`, () => HttpResponse.json({
        desde: '2026-08-20',
        hasta: '2026-08-20',
        totalCobrado: 2500,
        cantidad: 1,
        porMetodo: { TRANSFERENCIA: 2500 },
        cobros: [{
          id: 1,
          reparacionId: 7,
          monto: 2500,
          metodo: 'TRANSFERENCIA',
          referencia: 'OP-123',
          observaciones: 'Seña inicial',
          fecha: '2026-08-20T10:00:00',
          estado: 'ACTIVO',
          anuladoAt: null,
          anuladoPorNombre: null,
          motivoAnulacion: null,
        }],
      })),
    );

    renderUI();

    expect(await screen.findByText(/Referencia:/)).toHaveTextContent('Referencia: OP-123');
    expect(screen.getByText('Observación: Seña inicial')).toBeVisible();
    expect(screen.queryByText(/OP-123.*Seña inicial/)).not.toBeInTheDocument();
  });
});

describe('NumerosPage Cobros — ventas de mostrador', () => {
  beforeEach(() => { mocks.cobrosHabilitado = true; mocks.isAdmin = true; });

  it('un cobro de una venta dice cuál es y quién lo registró', async () => {
    server.use(http.get(`${API}/caja`, () => HttpResponse.json({
      ...cajaVacia, totalCobrado: 5000, cantidad: 1, porMetodo: { EFECTIVO: 5000 },
      cobros: [{
        id: 1, reparacionId: null, ventaId: 40, ventaNumero: 12, registradoPorNombre: 'Ana', monto: 5000, metodo: 'EFECTIVO',
        referencia: null, observaciones: null, fecha: '2026-08-13T10:00:00', estado: 'ACTIVO',
        anuladoAt: null, anuladoPorNombre: null, motivoAnulacion: null,
      }],
    })));
    renderUI();
    expect(await screen.findByText('Venta N.º 12')).toBeVisible();
    expect(screen.getByText(/· Ana/)).toBeVisible();
    expect(screen.queryByText(/Reparación #/)).not.toBeInTheDocument();
  });
});

describe('NumerosPage Cobros — empleados', () => {
  beforeEach(() => {
    mocks.cobrosHabilitado = true;
    mocks.isAdmin = false;
    mocks.perfil.data = { taller: { empleadosVenCajaDelDia: false } };
    mocks.perfil.isPending = false;
    mocks.perfil.isError = false;
  });

  it('con el interruptor apagado explica que la caja es solo del administrador y no consulta nada', () => {
    let pedidos = 0;
    server.use(http.get(`${API}/caja`, () => { pedidos += 1; return HttpResponse.json(cajaVacia); }));

    renderUI();

    expect(screen.getByText('La caja la ve solo un administrador.')).toBeVisible();
    expect(screen.queryByRole('button', { name: /Período:/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Resumen de cobros' })).not.toBeInTheDocument();
    expect(pedidos).toBe(0);
  });

  it('con el interruptor encendido muestra solo hoy, con la nota y sin selector de fechas', async () => {
    const user = userEvent.setup();
    mocks.perfil.data = { taller: { empleadosVenCajaDelDia: true } };
    const requests: string[] = [];
    server.use(http.get(`${API}/caja`, ({ request }) => {
      requests.push(new URL(request.url).search);
      return HttpResponse.json(cajaVacia);
    }));

    renderUI(['/numeros/cobros?desde=2026-08-01&hasta=2026-08-15']);

    expect(screen.getByText('Ves solo la caja de hoy. La caja completa la ve un administrador.')).toBeVisible();
    await user.click(screen.getByRole('button', { name: '¿Qué incluye Cobros?' }));
    expect(screen.getByRole('note', { name: 'Qué muestra Cobros' })).toHaveTextContent(/registrados manualmente en OrdenFix hoy\./);
    expect(screen.queryByText(/período seleccionado/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Período:/ })).not.toBeInTheDocument();
    expect(await screen.findByText('Cobrado hoy')).toBeVisible();
    expect(requests).toEqual(['']);
  });

  it('mientras llega el perfil no muestra el bloqueo ni consulta la caja', () => {
    mocks.perfil.data = undefined;
    mocks.perfil.isPending = true;

    renderUI();

    expect(screen.queryByText('La caja la ve solo un administrador.')).not.toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Cargando cobros' })).toBeVisible();
  });
});
