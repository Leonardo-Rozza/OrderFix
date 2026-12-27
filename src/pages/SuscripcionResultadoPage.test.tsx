import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { ReactNode } from 'react';
import { http, HttpResponse } from 'msw';
import { SuscripcionResultadoPage, PagoSinConfirmar } from './SuscripcionResultadoPage';
import { guardarMotivoPago, leerMotivoPago, motivoDe, olvidarMotivoPago } from '../features/planes/retornoPago';
import { ProtectedRoute } from '../router/guards';
import { authStore } from '../store/auth.store';
import { queryClient } from '../api/queryClient';
import { SUSCRIPCION_KEY } from '../api/queries/suscripcion.queries';
import { API, server } from '../test/server';
import type { Suscripcion } from '../types';

vi.mock('../layouts/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('../utils/toast', async (original) => ({
  ...await original<typeof import('../utils/toast')>(),
  showError: vi.fn(),
  showSuccess: vi.fn(),
}));
vi.mock('../lib/sentry', () => ({ captureError: vi.fn() }));

const free = {
  plan: 'FREE', estado: 'ACTIVA', fechaInicio: '2026-09-12', fechaFinTrial: null,
  proximoCobro: null, reparacionesEsteMes: 1, limiteReparacionesMes: 25,
  funciones: { inventario: false, cobros: false, empleadosMultiples: false },
};
const pro = {
  ...free, plan: 'PRO', limiteReparacionesMes: null,
  funciones: { inventario: true, cobros: true, empleadosMultiples: true },
};
const perfil = {
  usuario: { id: 1, username: 'Titular sintético', email: 'mp-probe@taller.invalid', role: 'ADMIN', emailVerificado: true },
  taller: { id: 1, nombre: 'Taller sintético', telefono: null },
};

const renderReturn = () => {
  const router = createMemoryRouter([
    { path: '/suscripcion/resultado', element: <ProtectedRoute><SuscripcionResultadoPage /></ProtectedRoute> },
    { path: '/dashboard', element: <ProtectedRoute><h1>Inicio del taller</h1></ProtectedRoute> },
    { path: '/login', element: <h1>Login</h1> },
  ], { initialEntries: ['/suscripcion/resultado'] });
  render(<QueryClientProvider client={queryClient}><RouterProvider router={router} /></QueryClientProvider>);
  return router;
};

beforeEach(() => {
  queryClient.clear();
  authStore.getState().login(
    `header.${btoa(JSON.stringify({ sid: 'test-session', auth_time: 1, iat: 1, role: 'ROLE_ADMIN', tallerId: 1, exp: Math.floor(Date.now() / 1000) + 3600 }))}.signature`,
    'mp-probe@taller.invalid',
  );
  server.use(
    http.get(`${API}/perfil`, () => HttpResponse.json(perfil)),
    http.get(`${API}/legales/pendientes`, () => HttpResponse.json([])),
  );
});

afterEach(() => {
  cleanup();
  queryClient.clear();
  authStore.getState().logout();
  olvidarMotivoPago();
});

describe('SuscripcionResultadoPage — retorno con guard y caché reales', () => {
  it('al regresar por historial reconsulta y no confirma desde el PRO anterior mientras espera', async () => {
    let remoto: typeof free | typeof pro = pro;
    let consultas = 0;
    let retenerRespuesta = false;
    let release!: () => void;
    const held = new Promise<void>((resolve) => { release = resolve; });
    server.use(http.get(`${API}/suscripcion`, async () => {
      consultas++;
      if (retenerRespuesta) await held;
      return HttpResponse.json(remoto);
    }));
    const router = renderReturn();
    expect(await screen.findByRole('heading', { name: /tu plan pro está activo/i })).toBeVisible();
    const consultasConfirmadas = consultas;

    fireEvent.click(screen.getByRole('link', { name: 'Ir al inicio' }));
    expect(await screen.findByRole('heading', { name: 'Inicio del taller' })).toBeVisible();
    // Una baja remota/webhook posterior no avisa al navegador ya abierto.
    remoto = free;
    retenerRespuesta = true;
    try {
      await act(async () => { await router.navigate(-1); });
      expect(screen.queryByRole('heading', { name: /tu plan pro está activo/i })).not.toBeInTheDocument();
      expect(screen.getByRole('heading', { name: /confirmando tu suscripción/i })).toBeVisible();
      await waitFor(() => expect(consultas).toBeGreaterThan(consultasConfirmadas));
      release();
      await waitFor(() => expect(queryClient.getQueryData(SUSCRIPCION_KEY)).toMatchObject({ plan: 'FREE', estado: 'ACTIVA' }));
      expect(screen.queryByRole('heading', { name: /tu plan pro está activo/i })).not.toBeInTheDocument();
    } finally { release(); }
  }, 10000);

  it('un retorno nuevo con caché vacía confirma sólo después de leer PRO remoto', async () => {
    let remoto: typeof free | typeof pro = free;
    let consultas = 0;
    server.use(http.get(`${API}/suscripcion`, () => {
      consultas++;
      return HttpResponse.json(remoto);
    }));
    renderReturn();
    expect(await screen.findByRole('heading', { name: /confirmando tu suscripción/i })).toBeVisible();
    expect(screen.queryByRole('heading', { name: /tu plan pro está activo/i })).not.toBeInTheDocument();
    await waitFor(() => expect(queryClient.getQueryState(SUSCRIPCION_KEY)?.fetchStatus).toBe('idle'));
    const consultasPendientes = consultas;
    remoto = pro;

    expect(await screen.findByRole('heading', { name: /tu plan pro está activo/i }, { timeout: 6000 })).toBeVisible();
    expect(consultas).toBe(consultasPendientes + 1);
  }, 8000);

  it('un fallo durante polling lo muestra SessionGate y su reintento recupera la confirmación', async () => {
    let fase: 'pendiente' | 'error' | 'confirmado' = 'pendiente';
    let consultas = 0;
    server.use(http.get(`${API}/suscripcion`, () => {
      consultas++;
      return fase === 'error'
        ? HttpResponse.json({ message: 'Fallo temporal sintético' }, { status: 500 })
        : HttpResponse.json(fase === 'confirmado' ? pro : free);
    }));
    renderReturn();
    expect(await screen.findByRole('heading', { name: /confirmando tu suscripción/i })).toBeVisible();
    await waitFor(() => expect(queryClient.getQueryState(SUSCRIPCION_KEY)?.fetchStatus).toBe('idle'));
    fase = 'error';

    expect(await screen.findByText('No pudimos validar tu sesión', {}, { timeout: 9500 })).toBeVisible();
    expect(screen.queryByText('Todavía no pudimos confirmarlo')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /tu plan pro está activo/i })).not.toBeInTheDocument();
    expect(authStore.getState().isAuthenticated).toBe(true);
    const consultasAntesDeReintentar = consultas;
    fase = 'confirmado';
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    await waitFor(() => expect(screen.getByRole('heading', { name: /tu plan pro está activo/i })).toBeVisible());
    expect(consultas).toBeGreaterThan(consultasAntesDeReintentar);
  }, 15000);
});

describe('pago rechazado', () => {
  const renovacion = { estado: 'ACTIVA', precioMensual: 14900, moneda: 'ARS', precioDespues: null, cobrosPromocionRestantes: null };

  it('dice que PRO no se activó y deja de consultar', async () => {
    server.use(http.get(`${API}/suscripcion`, () => HttpResponse.json({ ...free, cobroRechazado: true, renovacion })));
    renderReturn();
    expect(await screen.findByRole('heading', { name: 'Mercado Pago rechazó el pago' })).toBeVisible();
    expect(screen.getByText(/El taller sigue igual que antes/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Ver mi plan' })).toBeVisible();
    expect(screen.queryByText(/Confirmando/)).not.toBeInTheDocument();
  });

  it('un PRO vigente manda sobre un rechazo de la renovación', async () => {
    server.use(http.get(`${API}/suscripcion`, () => HttpResponse.json({ ...pro, cobroRechazado: true, renovacion })));
    renderReturn();
    expect(await screen.findByRole('heading', { name: /tu plan pro está activo/i })).toBeVisible();
  });
});

describe('volver a activar la renovación', () => {
  const cancelada = { ...pro, renovacionCancelada: true, accesoProHasta: '2030-01-27T15:00:00Z' };

  it('seguir siendo PRO no alcanza: confirma recién cuando la renovación está activa', async () => {
    guardarMotivoPago('reactivacion');
    let remoto: object = cancelada;
    server.use(http.get(`${API}/suscripcion`, () => HttpResponse.json(remoto)));
    renderReturn();
    expect(await screen.findByRole('heading', { name: /confirmando tu suscripción/i })).toBeVisible();
    await waitFor(() => expect(queryClient.getQueryData(SUSCRIPCION_KEY)).toMatchObject({ renovacionCancelada: true }));
    expect(screen.queryByRole('heading', { name: 'Tu renovación está activa' })).not.toBeInTheDocument();
    remoto = { ...cancelada, renovacionCancelada: false, proximoCobro: '2030-01-27' };
    await act(async () => { await queryClient.refetchQueries({ queryKey: SUSCRIPCION_KEY }); });
    expect(await screen.findByRole('heading', { name: 'Tu renovación está activa' })).toBeVisible();
    expect(screen.getByText(/El próximo cobro es el 27\/01\/2030/)).toBeVisible();
  });
});

describe('primer pago', () => {
  it('festeja una sola vez, con el próximo cobro y cada función a un toque', async () => {
    guardarMotivoPago('alta');
    const renovacion = { estado: 'ACTIVA', precioMensual: 14900, moneda: 'ARS', precioDespues: 24900, cobrosPromocionRestantes: 5 };
    server.use(http.get(`${API}/suscripcion`, () => HttpResponse.json({ ...pro, proximoCobro: '2030-01-27', renovacion })));
    renderReturn();
    expect(await screen.findByRole('heading', { name: '¡Tu taller ya es PRO!' })).toBeVisible();
    expect(screen.getByText(/El próximo cobro es el 27\/01\/2030, de \$\s14\.900\./)).toBeVisible();
    for (const [nombre, destino] of [
      ['Reparaciones sin límite', '/reparaciones'], ['Inventario', '/inventario'], ['Ventas de mostrador', '/ventas'],
      ['Salidas y cierre de caja', '/salidas'], ['Cobros y números', '/numeros'], ['Empleados', '/usuarios'],
    ]) {
      expect(screen.getByRole('link', { name: new RegExp(`^${nombre}`) })).toHaveAttribute('href', destino);
    }
    expect(leerMotivoPago()).toBeNull();
  });

  it('quien ya tiene PRO vuelve a activar; el resto contrata', () => {
    expect(motivoDe({ ...pro, renovacionCancelada: true } as Suscripcion)).toBe('reactivacion');
    expect(motivoDe({ ...pro, estado: 'VENCIDA' } as Suscripcion)).toBe('alta');
    expect(motivoDe(free as Suscripcion)).toBe('alta');
    expect(motivoDe(undefined)).toBe('alta');
  });
});

describe('PagoSinConfirmar', () => {
  it('con días ya pagados dice que siguen y no manda a soporte', () => {
    render(<PagoSinConfirmar hasta="27/01/2030" onRetry={vi.fn()} onPlanes={vi.fn()} />);
    expect(screen.getByText(/Seguís con PRO hasta el 27\/01\/2030/)).toBeVisible();
    expect(screen.queryByText(/soporte/)).not.toBeInTheDocument();
  });
  it('dice qué hacer si Mercado Pago cobró pero PRO todavía no está activo', () => {
    const onRetry = vi.fn();
    const onPlanes = vi.fn();
    render(<PagoSinConfirmar onRetry={onRetry} onPlanes={onPlanes} />);

    expect(screen.getByRole('heading', { name: 'Todavía no pudimos confirmarlo' })).toBeVisible();
    expect(screen.getByText(/Si Mercado Pago te cobró, esperá unos minutos y volvé a revisar desde Planes/)).toBeVisible();
    expect(screen.getByText(/Si pasa un rato y PRO sigue sin activarse, escribí a soporte con la fecha del pago/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ver planes' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onPlanes).toHaveBeenCalledTimes(1);
  });

  it('no usa emoji en la confirmación de PRO', async () => {
    server.use(http.get(`${API}/suscripcion`, () => HttpResponse.json(pro)), http.get(`${API}/perfil`, () => HttpResponse.json(perfil)));
    renderReturn();
    const titulo = await screen.findByRole('heading', { name: /tu plan pro está activo/i }, { timeout: 6000 });
    expect(titulo).toHaveTextContent(/^Tu plan PRO está activo$/);
  }, 8000);
});
