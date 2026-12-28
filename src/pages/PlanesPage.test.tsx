import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { delay, http, HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router';
import type { ReactNode } from 'react';
import { server, API } from '../test/server';
import { authStore } from '../store/auth.store';
import { PlanesPage } from './PlanesPage';
import { showError } from '../utils/toast';

vi.mock('../layouts/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

const navegaciones: string[] = [];
vi.mock('../utils/checkoutRedirect', async (original) => {
  const actual = await original<typeof import('../utils/checkoutRedirect')>();
  return { ...actual, openCheckout: (url: unknown) => actual.openCheckout(url, (destino) => { navegaciones.push(destino); }) };
});

vi.mock('../utils/toast', async (original) => ({
  ...await original<typeof import('../utils/toast')>(),
  showError: vi.fn(),
  showSuccess: vi.fn(),
}));

const b64url = (value: object) =>
  btoa(JSON.stringify(value)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');

const adminToken = `${b64url({ alg: 'HS256' })}.${b64url({
  sid: 'test-session', auth_time: 1, iat: 1,
  sub: 'admin@ordenfix.test', tallerId: 1,
  role: 'ROLE_ADMIN',
  exp: Math.floor(Date.now() / 1000) + 3600,
})}.firma`;

const employeeToken = `${b64url({ alg: 'HS256' })}.${b64url({
  sid: 'test-session', auth_time: 1, iat: 1,
  sub: 'empleado@ordenfix.test', tallerId: 1,
  role: 'ROLE_USER',
  exp: Math.floor(Date.now() / 1000) + 3600,
})}.firma`;

const base = {
  fechaInicio: '2026-08-01',
  fechaFinTrial: null,
  proximoCobro: null,
  reparacionesEsteMes: 7,
  ofertaPro: { precioMensual: 31234.56, moneda: 'ARS', contratacionDisponible: true },
};

const freeActiva = {
  ...base,
  plan: 'FREE',
  estado: 'ACTIVA',
  limiteReparacionesMes: 25,
  funciones: { inventario: false, cobros: false, empleadosMultiples: false },
};

const proActiva = {
  ...base,
  plan: 'PRO',
  estado: 'ACTIVA',
  limiteReparacionesMes: null,
  funciones: { inventario: true, cobros: true, empleadosMultiples: true },
};

const renderPage = () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter><PlanesPage /></MemoryRouter>
    </QueryClientProvider>,
  );
};

beforeEach(() => {
  authStore.getState().login(adminToken, 'admin@ordenfix.test');
  window.history.replaceState({}, '', '/');
  vi.mocked(showError).mockClear();
  navegaciones.length = 0;
});

afterEach(() => {
  cleanup();
  authStore.getState().logout();
  window.history.replaceState({}, '', '/');
});

describe('PlanesPage', () => {
  it('muestra un estado neutral mientras verifica la capacidad efectiva', async () => {
    server.use(
      http.get(`${API}/suscripcion`, async () => {
        await delay(80);
        return HttpResponse.json({
          ...base,
          plan: 'FREE',
          estado: 'ACTIVA',
          limiteReparacionesMes: 25,
          funciones: { inventario: false, cobros: false, empleadosMultiples: false },
        });
      }),
    );

    renderPage();

    expect(screen.getByRole('status')).toHaveTextContent(/verificando tu plan/i);
    expect(screen.queryByRole('button', { name: /suscribirme|activar pro|contratar pro/i })).not.toBeInTheDocument();
    expect(await screen.findByText(/plan gratis activo/i)).toBeInTheDocument();
  });

  it.each([
    ['titular', adminToken, true],
    ['empleado', employeeToken, false],
  ])('muestra los botones de baja y arrepentimiento solo a quien contrata (%s)', async (_quien, token, visibles) => {
    authStore.getState().login(token, 'alguien@ordenfix.test');
    server.use(http.get(`${API}/suscripcion`, () => HttpResponse.json(proActiva)));
    renderPage();
    expect(await screen.findByText(/plan pro activo/i)).toBeInTheDocument();
    expect(screen.queryAllByRole('link', { name: 'Botón de baja de servicio' })).toHaveLength(visibles ? 1 : 0);
    expect(screen.queryAllByRole('link', { name: 'Botón de arrepentimiento' })).toHaveLength(visibles ? 1 : 0);
  });

  it('permite reintentar si no se pudo consultar la suscripción', async () => {
    let intentos = 0;
    server.use(
      http.get(`${API}/suscripcion`, () => {
        intentos += 1;
        if (intentos === 1) {
          return HttpResponse.json({ message: 'Temporal' }, { status: 500 });
        }
        return HttpResponse.json({
          ...base,
          plan: 'FREE',
          estado: 'ACTIVA',
          limiteReparacionesMes: 25,
          funciones: { inventario: false, cobros: false, empleadosMultiples: false },
        });
      }),
    );

    renderPage();

    expect(await screen.findByText(/no pudimos verificar tu plan/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /suscribirme|activar pro|contratar pro/i })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /reintentar/i }));
    expect(await screen.findByText(/plan gratis activo/i)).toBeInTheDocument();
    expect(intentos).toBe(2);
  });

  it.each([
    {
      nombre: 'FREE/TRIAL',
      respuesta: {
        ...base,
        plan: 'FREE',
        estado: 'TRIAL',
        fechaFinTrial: '2026-08-31',
        limiteReparacionesMes: null,
        funciones: { inventario: true, cobros: true, empleadosMultiples: true },
      },
      estadoVisible: /prueba pro activa/i,
      detalle: /reparaciones ilimitadas.*inventario.*cobros.*varios empleados/i,
      accion: /activar pro ahora/i,
    },
    {
      nombre: 'FREE/ACTIVA',
      respuesta: {
        ...base,
        plan: 'FREE',
        estado: 'ACTIVA',
        limiteReparacionesMes: 25,
        funciones: { inventario: false, cobros: false, empleadosMultiples: false },
      },
      estadoVisible: /plan gratis activo/i,
      detalle: /7 de 25 reparaciones/i,
      accion: /suscribirme a pro/i,
    },
    {
      nombre: 'PRO/ACTIVA',
      respuesta: {
        ...base,
        plan: 'PRO',
        estado: 'ACTIVA',
        proximoCobro: '2026-09-01',
        limiteReparacionesMes: null,
        funciones: { inventario: true, cobros: true, empleadosMultiples: true },
      },
      estadoVisible: /plan pro activo/i,
      detalle: /reparaciones ilimitadas.*inventario.*cobros.*varios empleados/i,
      accion: /cancelar renovación/i,
    },
    {
      nombre: 'PRO/VENCIDA',
      respuesta: {
        ...base,
        plan: 'PRO',
        estado: 'VENCIDA',
        limiteReparacionesMes: null,
        funciones: { inventario: false, cobros: false, empleadosMultiples: false },
      },
      estadoVisible: /plan pro vencido/i,
      detalle: /funciones pro están pausadas/i,
      accion: /contratar pro/i,
    },
    {
      nombre: 'PRO/CANCELADA',
      respuesta: {
        ...base,
        plan: 'PRO',
        estado: 'CANCELADA',
        limiteReparacionesMes: null,
        funciones: { inventario: false, cobros: false, empleadosMultiples: false },
      },
      estadoVisible: /plan pro cancelado/i,
      detalle: /funciones pro están pausadas/i,
      accion: /contratar pro/i,
    },
  ])('representa $nombre con los datos contractuales', async ({ respuesta, estadoVisible, detalle, accion }) => {
    server.use(http.get(`${API}/suscripcion`, () => HttpResponse.json(respuesta)));

    renderPage();

    expect(await screen.findByText(estadoVisible)).toBeInTheDocument();
    expect(screen.getAllByText(detalle).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Cobros manuales, datos para cobrar y resumen digital')).toHaveLength(2);
    expect(screen.getByText(/inventario, ventas, salidas, cierre de caja, cobros y varios empleados/i)).toBeVisible();
    expect(screen.queryByText(/cobros, caja y recibo/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: accion })).toBeInTheDocument();
    if (respuesta.plan === 'PRO' && respuesta.estado === 'ACTIVA') expect(screen.getByText('Tu plan actual')).toBeVisible();
    expect(screen.getByText(/\$\s*31\.234,56/)).toBeVisible();
    expect(screen.queryByRole('button', { name: /exportar a excel/i })).not.toBeInTheDocument();
    if (respuesta.estado === 'CANCELADA') {
      expect(screen.getByText('CANCELADO', { exact: true })).toBeVisible();
      expect(screen.queryByText('VENCIDO', { exact: true })).not.toBeInTheDocument();
    }
  });

  it('usa el límite recibido y no deja fijo el valor del plan FREE', async () => {
    server.use(
      http.get(`${API}/suscripcion`, () =>
        HttpResponse.json({
          ...base,
          plan: 'FREE',
          estado: 'ACTIVA',
          limiteReparacionesMes: 37,
          funciones: { inventario: false, cobros: false, empleadosMultiples: false },
        }),
      ),
    );

    renderPage();

    await waitFor(() => expect(screen.getAllByText(/37/).length).toBeGreaterThan(0));
    expect(screen.queryByText(/hasta 25/i)).not.toBeInTheDocument();
  });

  it.each(['FREE', 'PRO'])('orienta al empleado al titular y no le ofrece gestionar el plan %s', async (plan) => {
    authStore.getState().login(employeeToken, 'empleado@ordenfix.test');
    let mutations = 0;
    server.use(
      http.get(`${API}/suscripcion`, () => HttpResponse.json({
        ...base,
        plan,
        estado: 'ACTIVA',
        limiteReparacionesMes: plan === 'FREE' ? 25 : null,
        funciones: { inventario: plan === 'PRO', cobros: plan === 'PRO', empleadosMultiples: plan === 'PRO' },
      })),
      http.post(`${API}/pagos/suscripcion`, () => { mutations++; return HttpResponse.json({}); }),
      http.post(`${API}/pagos/suscripcion/cancelar`, () => { mutations++; return HttpResponse.json({}); }),
    );
    renderPage();

    expect(await screen.findByRole('heading', { name: 'El plan de tu taller' })).toBeVisible();
    expect(screen.getByText(/El titular administra la suscripción/)).toBeVisible();
    expect(screen.queryByRole('button', { name: /suscribirme|activar pro|contratar pro|cancelar renovación/i })).not.toBeInTheDocument();
    expect(mutations).toBe(0);
  });

  it('sin los datos de facturación, el empleado ve su plan y ningún error de precio', async () => {
    authStore.getState().login(employeeToken, 'empleado@ordenfix.test');
    server.use(http.get(`${API}/suscripcion`, () => HttpResponse.json({
      ...proActiva, proximoCobro: null, ofertaPro: null, accesoProHasta: null, renovacionCancelada: null,
      cortesiaProHasta: null, cobroRechazado: null, margenHasta: null, renovacion: null,
    })));
    renderPage();

    expect(await screen.findByText('Plan PRO activo')).toBeVisible();
    expect(screen.getByText('Tu plan actual')).toBeVisible();
    expect(screen.queryByText('Precio y contratación no disponibles')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reintentar oferta PRO' })).not.toBeInTheDocument();
  });

  it('al contratar enlaza los términos vigentes, y sin términos publicados no dice nada', async () => {
    const terminos = {
      id: 7, tipo: 'TERMINOS', version: '1.0', titulo: 'Términos y Condiciones', sha256: 'a'.repeat(64),
      publicadoEn: '2026-12-11T12:00:00Z', contenido: '# Términos',
    };
    const oferta = { ...freeActiva, ofertaPro: { precioMensual: 24900, moneda: 'ARS', contratacionDisponible: true } };
    server.use(
      http.get(`${API}/suscripcion`, () => HttpResponse.json(oferta)),
      http.get(`${API}/legales/documentos`, () => HttpResponse.json([terminos])),
    );
    renderPage();
    const enlace = await screen.findByRole('link', { name: 'Términos y Condiciones' });
    expect(enlace).toHaveAttribute('href', '/terminos');
    expect(enlace).toHaveAttribute('target', '_blank');

    cleanup();
    server.use(http.get(`${API}/legales/documentos`, () => HttpResponse.json([])));
    renderPage();
    expect(await screen.findByRole('button', { name: 'Suscribirme a PRO' })).toBeEnabled();
    expect(screen.queryByText(/Se aplican los/)).not.toBeInTheDocument();
  });

  it('muestra precio y moneda del servicio con contratación apagada sin iniciar solicitudes', async () => {
    let checkouts = 0;
    server.use(
      http.get(`${API}/suscripcion`, () => HttpResponse.json({
        ...freeActiva,
        ofertaPro: { precioMensual: 480.75, moneda: 'USD', contratacionDisponible: false },
      })),
      http.post(`${API}/pagos/suscripcion`, () => { checkouts++; return HttpResponse.json({}); }),
    );
    renderPage();

    expect(await screen.findByText(/USD\s*480,75/)).toBeVisible();
    expect(screen.getAllByText('La contratación de PRO no está disponible por el momento.')).toHaveLength(1);
    const contratar = screen.getByRole('button', { name: 'Suscribirme a PRO' });
    expect(contratar).toHaveAttribute('aria-disabled', 'true');
    expect(contratar).toHaveAccessibleDescription('La contratación de PRO no está disponible por el momento.');
    await userEvent.click(contratar);
    expect(checkouts).toBe(0);
  });

  it.each([
    { nombre: 'ausente', ofertaPro: undefined },
    { nombre: 'incompleta', ofertaPro: { precioMensual: 123, moneda: 'ARS' } },
  ])('cierra la contratación cuando la oferta está $nombre y permite consultar de nuevo', async ({ ofertaPro }) => {
    let consultas = 0;
    let checkouts = 0;
    server.use(
      http.get(`${API}/suscripcion`, () => {
        consultas++;
        return HttpResponse.json(consultas === 1 ? { ...freeActiva, ofertaPro } : freeActiva);
      }),
      http.post(`${API}/pagos/suscripcion`, () => { checkouts++; return HttpResponse.json({}); }),
    );
    renderPage();

    expect(await screen.findByText('Precio y contratación no disponibles')).toBeVisible();
    expect(screen.getByText('Plan gratis activo')).toBeVisible();
    expect(screen.queryByText(/ARS/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /suscribirme|activar pro|contratar pro/i })).not.toBeInTheDocument();
    expect(checkouts).toBe(0);
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar oferta PRO' }));
    expect(await screen.findByRole('button', { name: 'Suscribirme a PRO' })).toBeEnabled();
    expect(screen.getByText(/\$\s*31\.234,56/)).toBeVisible();
    expect(consultas).toBe(2);
    expect(checkouts).toBe(0);
  });

  it('mantiene funciones y cancelación de PRO aunque falte la oferta', async () => {
    server.use(http.get(`${API}/suscripcion`, () => HttpResponse.json({ ...proActiva, ofertaPro: null })));
    renderPage();

    expect(await screen.findByText('Plan PRO activo')).toBeVisible();
    expect(screen.getByText(/Reparaciones ilimitadas.*inventario.*cobros manuales.*varios empleados/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Cancelar renovación' })).toBeEnabled();
    expect(screen.getByText('Precio y contratación no disponibles')).toBeVisible();
  });

  it('shows the courtesy end date and no payment or cancellation prompt while it lasts', async () => {
    server.use(http.get(`${API}/suscripcion`, () => HttpResponse.json({ ...proActiva, cortesiaProHasta: '2027-06-30' })));
    renderPage();

    expect((await screen.findAllByText('PRO de cortesía hasta 30/06/2027')).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /suscribirme|activar pro|contratar pro/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancelar renovación' })).not.toBeInTheDocument();
    expect(screen.queryByText(/31\.234/)).not.toBeInTheDocument();
  });

  it('el ADMIN inicia una sola contratación confirmada y bloquea la acción mientras espera', async () => {
    let checkouts = 0;
    let release!: () => void;
    const held = new Promise<void>((resolve) => { release = resolve; });
    server.use(
      http.get(`${API}/suscripcion`, () => HttpResponse.json(freeActiva)),
      http.post(`${API}/pagos/suscripcion`, async () => {
        checkouts++;
        await held;
        return HttpResponse.json({ initPoint: 'https://www.mercadopago.com.ar/subscriptions/checkout?preapproval_id=abc' });
      }),
    );
    renderPage();
    const button = await screen.findByRole('button', { name: 'Suscribirme a PRO' });
    fireEvent.click(button);

    try {
      await waitFor(() => expect(button).toHaveTextContent('Redirigiendo…'));
      expect(button).toBeDisabled();
      expect(button).toHaveAttribute('aria-busy', 'true');
      fireEvent.click(button);
      await waitFor(() => expect(checkouts).toBe(1));
      release();
      await waitFor(() => expect(navegaciones).toEqual(['https://www.mercadopago.com.ar/subscriptions/checkout?preapproval_id=abc']));
      expect(checkouts).toBe(1);
    } finally { release(); }
  });

  it('el ADMIN puede cancelar PRO con la contratación apagada y ve la confirmación del servicio', async () => {
    const ofertaPro = { ...base.ofertaPro, contratacionDisponible: false };
    let cancelaciones = 0;
    server.use(
      http.get(`${API}/suscripcion`, () => HttpResponse.json({ ...(cancelaciones ? freeActiva : proActiva), ofertaPro })),
      http.post(`${API}/pagos/suscripcion/cancelar`, () => {
        cancelaciones++;
        return HttpResponse.json({ ...freeActiva, ofertaPro });
      }),
    );
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Cancelar renovación' }));
    const dialog = screen.getByRole('dialog', { name: 'Cancelar renovación' });
    expect(dialog).toHaveTextContent('Vas a cancelar la renovación.');
    expect(dialog).toHaveTextContent('Seguís con PRO hasta el final del período que ya pagaste');
    expect(dialog).toHaveTextContent('¿Querés continuar?');
    expect(dialog).not.toHaveTextContent(/backend|Deseas/i);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancelar renovación' }));

    expect(await screen.findByText('Plan gratis activo')).toBeVisible();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(cancelaciones).toBe(1);
    expect(screen.getAllByText('La contratación de PRO no está disponible por el momento.')).toHaveLength(1);
  });

  it('mantiene PRO y la confirmación abierta si la cancelación falla, con un aviso y reintento', async () => {
    let cancelaciones = 0;
    server.use(
      http.get(`${API}/suscripcion`, () => HttpResponse.json(cancelaciones === 2 ? freeActiva : proActiva)),
      http.post(`${API}/pagos/suscripcion/cancelar`, () => {
        cancelaciones++;
        return cancelaciones === 1
          ? HttpResponse.json({ message: 'No pudimos confirmar la cancelación.' }, { status: 502 })
          : HttpResponse.json(freeActiva);
      }),
    );
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Cancelar renovación' }));
    const dialog = screen.getByRole('dialog', { name: 'Cancelar renovación' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancelar renovación' }));

    await waitFor(() => expect(showError).toHaveBeenCalledTimes(1));
    expect(showError).toHaveBeenCalledWith('No pudimos confirmar la cancelación.');
    expect(dialog).toBeVisible();
    expect(screen.getByText('Plan PRO activo')).toBeInTheDocument();
    expect(screen.queryByText('Plan gratis activo')).not.toBeInTheDocument();
    const retry = within(dialog).getByRole('button', { name: 'Cancelar renovación' });
    await waitFor(() => expect(retry).toBeEnabled());
    await userEvent.click(retry);

    expect(await screen.findByText('Plan gratis activo')).toBeVisible();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(cancelaciones).toBe(2);
    expect(showError).toHaveBeenCalledTimes(1);
  });
  it('retains paid PRO after confirmed cancellation and shows the paid date as local dd/mm/aaaa', async () => {
    const cancelled = { ...proActiva, renovacionCancelada: true, accesoProHasta: '2030-11-08T10:45:00-03:00' };
    let cancellations = 0;
    server.use(
      http.get(`${API}/suscripcion`, () => HttpResponse.json({ ...proActiva, accesoProHasta: cancelled.accesoProHasta })),
      http.post(`${API}/pagos/suscripcion/cancelar`, () => { cancellations++; return HttpResponse.json(cancelled); }),
    );
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Cancelar renovación' }));
    const dialog = screen.getByRole('dialog', { name: 'Cancelar renovación' });
    expect(dialog).toHaveTextContent('Seguís con PRO hasta el 08/11/2030 y después pasás al plan gratis');
    expect(dialog).not.toHaveTextContent(/UTC|13:45/);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancelar renovación' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByText('Plan PRO activo')).toBeVisible();
    expect(screen.getByText(/Renovación cancelada\. Seguís con PRO hasta el 08\/11\/2030\./)).toBeVisible();
    expect(screen.queryByText(/UTC/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancelar renovación' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /contratar|activar pro|suscribirme/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Volver a activar la renovación' })).toBeEnabled();
    expect(cancellations).toBe(1);
  });

  describe('volver a activar la renovación', () => {
    const reactivar = 'Volver a activar la renovación';
    const cancelada = {
      ...proActiva, renovacionCancelada: true, accesoProHasta: '2030-11-08T10:45:00-03:00', renovacion: null,
      ofertaPro: { precioMensual: 14900, moneda: 'ARS', contratacionDisponible: true, precioDespues: 24900, mesesPromocion: 5 },
    };

    it('dice que hoy no se cobra, cuándo es el próximo cobro y cuánto, y abre Mercado Pago', async () => {
      let altas = 0;
      server.use(
        http.get(`${API}/suscripcion`, () => HttpResponse.json(cancelada)),
        http.post(`${API}/pagos/suscripcion`, () => { altas++; return HttpResponse.json({ preapprovalId: 'pre-2', initPoint: 'https://www.mercadopago.com.ar/subscriptions/checkout?preapproval_id=pre-2' }); }),
      );
      renderPage();
      const boton = await screen.findByRole('button', { name: reactivar });
      expect(boton).toHaveAccessibleDescription(/Hoy no se te cobra nada: el próximo cobro es el 08\/11\/2030, de \$\s14\.900/);
      expect(boton).toHaveAccessibleDescription(/«días gratis»: son los que ya pagaste/);
      expect(screen.getByText(/Precio de fundador durante 5 meses\. Después, \$\s24\.900 por mes\./)).toBeVisible();
      await userEvent.click(boton);
      await waitFor(() => expect(navegaciones).toHaveLength(1));
      expect(altas).toBe(1);
    });

    it('el último día pagado avisa que se cobra hoy y que el mes se suma', async () => {
      const hoy = new Date();
      hoy.setHours(23, 59, 59, 0);
      server.use(http.get(`${API}/suscripcion`, () => HttpResponse.json({ ...cancelada, accesoProHasta: hoy.toISOString() })));
      renderPage();
      expect(await screen.findByRole('button', { name: reactivar })).toHaveAccessibleDescription(/Se te cobran \$\s14\.900 hoy y el mes nuevo se suma a lo que ya pagaste/);
    });

    it('con la contratación apagada queda a la vista y explica por qué no se puede', async () => {
      server.use(http.get(`${API}/suscripcion`, () => HttpResponse.json({ ...cancelada, ofertaPro: { ...cancelada.ofertaPro, contratacionDisponible: false } })));
      renderPage();
      const boton = await screen.findByRole('button', { name: reactivar });
      expect(boton).toHaveAttribute('aria-disabled', 'true');
      expect(boton).toHaveAccessibleDescription(/no está disponible por el momento/);
    });

    it.each([
      ['con la renovación en marcha', { ...cancelada, renovacionCancelada: false }],
      ['con PRO de cortesía', { ...cancelada, cortesiaProHasta: '2030-12-31' }],
    ])('no aparece %s', async (_, respuesta) => {
      server.use(http.get(`${API}/suscripcion`, () => HttpResponse.json(respuesta)));
      renderPage();
      expect(await screen.findByText('Tu plan actual')).toBeVisible();
      expect(screen.queryByRole('button', { name: reactivar })).not.toBeInTheDocument();
    });

    it('el empleado no la ve', async () => {
      authStore.getState().login(employeeToken, 'empleado@ordenfix.test');
      server.use(http.get(`${API}/suscripcion`, () => HttpResponse.json(cancelada)));
      renderPage();
      expect(await screen.findByText('Tu plan actual')).toBeVisible();
      expect(screen.queryByRole('button', { name: reactivar })).not.toBeInTheDocument();
    });
  });


  describe('prueba PRO', () => {
    const trial = {
      ...base,
      plan: 'FREE',
      estado: 'TRIAL',
      fechaFinTrial: '2026-12-24',
      diasRestantesPrueba: 7,
      soloLectura: false,
      limiteReparacionesMes: null,
      funciones: { inventario: true, cobros: true, empleadosMultiples: true },
    };

    it('muestra los días que quedan, la fecha de fin y qué pasa al terminar', async () => {
      server.use(http.get(`${API}/suscripcion`, () => HttpResponse.json(trial)));
      renderPage();

      expect(await screen.findByText(/Te quedan 7 días de prueba PRO · termina el 24\/12/)).toBeVisible();
      expect(screen.getByText(/Al terminar la prueba pasás al plan gratis: 25 reparaciones por mes, inventario, cobros, ventas y caja en solo lectura, solo entra el titular\./)).toBeVisible();
    });

    it('avisa que hoy es el último día', async () => {
      server.use(http.get(`${API}/suscripcion`, () => HttpResponse.json({ ...trial, diasRestantesPrueba: 0 })));
      renderPage();
      expect(await screen.findByText(/Hoy es el último día de tu prueba PRO/)).toBeVisible();
    });

    it('no llama "Prueba PRO" a la tarjeta gratis ni recomienda PRO mientras dura la prueba', async () => {
      server.use(http.get(`${API}/suscripcion`, () => HttpResponse.json(trial)));
      renderPage();
      await screen.findByText('Prueba PRO activa');

      expect(screen.getByRole('heading', { name: 'Plan gratis' })).toBeVisible();
      expect(screen.queryByText('RECOMENDADO')).not.toBeInTheDocument();
      expect(screen.getByText('PRUEBA ACTIVA')).toBeVisible();
      expect(screen.queryByText(/Free\b|FREE/)).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Activar PRO ahora' })).toBeEnabled();
    });
  });

  describe('suscripción viva en Mercado Pago', () => {
    const renovacion = { estado: 'ACTIVA', precioMensual: 14900, moneda: 'ARS', precioDespues: 24900, cobrosPromocionRestantes: 4 };
    const contratar = /suscribirme|activar pro|contratar pro/i;

    it('PRO activo muestra lo que paga, no la oferta de hoy', async () => {
      server.use(http.get(`${API}/suscripcion`, () => HttpResponse.json({ ...proActiva, renovacion })));
      renderPage();
      expect(await screen.findByText(/^\$\s14\.900$/)).toBeVisible();
      expect(screen.queryByText(/31\.234/)).not.toBeInTheDocument();
      expect(screen.getByText(/Te quedan 4 cobros a este precio\. Después pagás \$\s24\.900 por mes\./)).toBeVisible();
      expect(screen.getByRole('heading', { name: 'El plan de tu taller' })).toBeVisible();
      expect(screen.queryByText(/Empezá gratis/)).not.toBeInTheDocument();
    });

    it.each([
      ['en pausa', { ...proActiva, estado: 'VENCIDA', limiteReparacionesMes: 25, renovacion: { ...renovacion, estado: 'PAUSADA' } }, /Está en pausa en Mercado Pago/],
      ['rechazada durante la prueba', { ...freeActiva, estado: 'TRIAL', limiteReparacionesMes: null, cobroRechazado: true, renovacion }, /Mercado Pago rechazó el pago/],
      ['vencida sin cancelar', { ...freeActiva, renovacion }, /Estamos esperando que Mercado Pago confirme el pago/],
    ])('%s: se puede cancelar y después volver a contratar, sin un botón que termina en error', async (_, respuesta, detalle) => {
      let cancelada = false;
      server.use(
        http.get(`${API}/suscripcion`, () => HttpResponse.json(cancelada ? freeActiva : respuesta)),
        http.post(`${API}/pagos/suscripcion/cancelar`, () => { cancelada = true; return HttpResponse.json(freeActiva); }),
      );
      renderPage();
      expect(await screen.findByText(detalle)).toBeVisible();
      expect(screen.queryByText('RECOMENDADO')).not.toBeInTheDocument();
      if (respuesta.renovacion.estado === 'PAUSADA') {
        expect(screen.getByText('Plan PRO en pausa')).toBeVisible();
        expect(screen.getByText('EN PAUSA')).toBeVisible();
        expect(screen.queryByText(/vencido/i)).not.toBeInTheDocument();
      }
      expect(screen.queryByRole('button', { name: contratar })).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Cancelar suscripción' }));
      const dialog = screen.getByRole('dialog', { name: 'Cancelar suscripción' });
      await userEvent.click(within(dialog).getByRole('button', { name: 'Cancelar suscripción' }));
      expect(await screen.findByRole('button', { name: contratar })).toBeEnabled();
    });

    it('en pausa con días pagados sigue PRO, y al cancelar puede volver a activarla', async () => {
      const pausada = { ...proActiva, accesoProHasta: '2030-01-27T15:00:00Z', renovacionCancelada: false, renovacion: { ...renovacion, estado: 'PAUSADA' } };
      const cancelada = { ...pausada, renovacion: null, renovacionCancelada: true };
      let actual: object = pausada;
      server.use(
        http.get(`${API}/suscripcion`, () => HttpResponse.json(actual)),
        http.post(`${API}/pagos/suscripcion/cancelar`, () => { actual = cancelada; return HttpResponse.json(cancelada); }),
      );
      renderPage();
      expect(await screen.findByText('Plan PRO activo')).toBeVisible();
      expect(screen.getByText(/en pausa en Mercado Pago.*Seguís con PRO hasta el 27\/01\/2030/)).toBeVisible();
      expect(screen.queryByText(/Próximo cobro/)).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Cancelar renovación' }));
      await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancelar renovación' }));
      expect(await screen.findByRole('button', { name: 'Volver a activar la renovación' })).toBeEnabled();
    });

    it('el empleado no ve lo que paga el taller ni puede cancelar', async () => {
      authStore.getState().login(employeeToken, 'empleado@ordenfix.test');
      server.use(http.get(`${API}/suscripcion`, () => HttpResponse.json({ ...proActiva, renovacion })));
      renderPage();
      expect(await screen.findByText('Plan PRO activo')).toBeVisible();
      expect(screen.queryByText(/cobros a este precio/)).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /cancelar/i })).not.toBeInTheDocument();
    });

    it('PRO vencido muestra el cupo gratis que le queda', async () => {
      server.use(http.get(`${API}/suscripcion`, () => HttpResponse.json({ ...proActiva, estado: 'VENCIDA', limiteReparacionesMes: 25, renovacion })));
      renderPage();
      expect(await screen.findByText('Vas 7 de 25 reparaciones este mes')).toBeVisible();
    });
  });

  describe('contratación', () => {
    const fundador = { precioMensual: 14900, moneda: 'ARS', contratacionDisponible: true, precioDespues: 24900, mesesPromocion: 6 };

    it('dice cuánto dura el precio de fundador, cuánto sale después y que se renueva solo', async () => {
      server.use(http.get(`${API}/suscripcion`, () => HttpResponse.json({ ...freeActiva, ofertaPro: fundador })));
      renderPage();
      expect(await screen.findByText(/^\$\s14\.900$/)).toBeVisible();
      expect(screen.getByText(/Precio de fundador durante 6 meses\. Después, \$\s24\.900 por mes\./)).toBeVisible();
      expect(screen.getByText(/Se cobra todos los meses por Mercado Pago hasta que canceles/)).toBeVisible();
      expect(screen.queryByText(/días de prueba que te quedan/)).not.toBeInTheDocument();
    });

    it('en la prueba avisa que el mes pagado empieza hoy', async () => {
      server.use(http.get(`${API}/suscripcion`, () => HttpResponse.json({ ...freeActiva, estado: 'TRIAL', limiteReparacionesMes: null, ofertaPro: fundador })));
      renderPage();
      expect(await screen.findByText(/Si pagás hoy, tu mes empieza hoy: los días de prueba que te quedan no se suman/)).toBeVisible();
    });

    it('no redirige si el link de pago no es https y avisa el error', async () => {
      server.use(
        http.get(`${API}/suscripcion`, () => HttpResponse.json(freeActiva)),
        http.post(`${API}/pagos/suscripcion`, () => HttpResponse.json({ initPoint: 'http://pago.example/checkout' })),
      );
      renderPage();
      await userEvent.click(await screen.findByRole('button', { name: 'Suscribirme a PRO' }));

      await waitFor(() => expect(showError).toHaveBeenCalledWith('No pudimos abrir el pago. Probá de nuevo en un momento.'));
      expect(navegaciones).toEqual([]);
    });

    it('no redirige si falta el link de pago', async () => {
      server.use(
        http.get(`${API}/suscripcion`, () => HttpResponse.json(freeActiva)),
        http.post(`${API}/pagos/suscripcion`, () => HttpResponse.json({})),
      );
      renderPage();
      await userEvent.click(await screen.findByRole('button', { name: 'Suscribirme a PRO' }));
      await waitFor(() => expect(showError).toHaveBeenCalledTimes(1));
      expect(navegaciones).toEqual([]);
    });

    it('en el plan gratis dice qué pasa con inventario, cobros y usuarios', async () => {
      server.use(http.get(`${API}/suscripcion`, () => HttpResponse.json({ ...freeActiva, soloLectura: true })));
      renderPage();
      expect(await screen.findByRole('heading', { name: 'Plan gratis' })).toBeVisible();
      expect(screen.getAllByText('Solo lectura')).toHaveLength(3);
      expect(screen.getByText(/El plan gratis permite cargar hasta 25 reparaciones por mes/)).toBeVisible();
    });

    it('dice cuántas reparaciones van una sola vez y el estado solo explica la solo lectura', async () => {
      server.use(http.get(`${API}/suscripcion`, () => HttpResponse.json({ ...freeActiva, reparacionesEsteMes: 13, soloLectura: true })));
      renderPage();
      expect(await screen.findByText('Vas 13 de 25 reparaciones este mes')).toBeVisible();
      expect(screen.getAllByText(/Vas 13 de 25/)).toHaveLength(1);
      expect(screen.getByText('Inventario, cobros, ventas y caja quedan en solo lectura.')).toBeVisible();
    });

    it('muestra el precio entero sin decimales y "por mes"', async () => {
      server.use(http.get(`${API}/suscripcion`, () => HttpResponse.json({
        ...freeActiva, ofertaPro: { precioMensual: 24900, moneda: 'ARS', contratacionDisponible: true },
      })));
      renderPage();
      expect(await screen.findByText(/^\$\s24\.900$/)).toBeVisible();
      expect(screen.getByText('por mes')).toBeVisible();
      expect(screen.queryByText(/precio de contratación|ARS/)).not.toBeInTheDocument();
    });

    it('mantiene el código de moneda cuando no es ARS', async () => {
      server.use(http.get(`${API}/suscripcion`, () => HttpResponse.json({
        ...freeActiva, ofertaPro: { precioMensual: 480, moneda: 'USD', contratacionDisponible: true },
      })));
      renderPage();
      expect(await screen.findByText(/USD\s*480,00/)).toBeVisible();
    });
  });

  describe('tarjeta gratis durante la prueba', () => {
    const trial = {
      ...base,
      plan: 'FREE',
      estado: 'TRIAL',
      fechaFinTrial: '2026-12-24',
      diasRestantesPrueba: 7,
      soloLectura: false,
      limiteReparacionesMes: null,
      funciones: { inventario: true, cobros: true, empleadosMultiples: true },
    };

    it('lista el plan gratis como queda al terminar la prueba, sin depender de lo vigente', async () => {
      server.use(http.get(`${API}/suscripcion`, () => HttpResponse.json(trial)));
      renderPage();
      await screen.findByText('Prueba PRO activa');
      const gratis = screen.getByRole('heading', { name: 'Plan gratis' }).parentElement as HTMLElement;
      expect(within(gratis).getByText('Hasta 25')).toBeVisible();
      expect(within(gratis).getAllByText('Solo lectura')).toHaveLength(3);
      expect(within(gratis).queryByText('Ilimitadas')).not.toBeInTheDocument();
      expect(within(gratis).queryByText('Varios')).not.toBeInTheDocument();
      // El plan gratis es para el titular solo: no incluye empleados, ni siquiera uno.
      expect(within(gratis).getByText('Empleados')).toHaveClass('text-text-3');
    });

    it('no ofrece una acción en la tarjeta gratis', async () => {
      server.use(http.get(`${API}/suscripcion`, () => HttpResponse.json(trial)));
      renderPage();
      await screen.findByText('Prueba PRO activa');
      expect(screen.getByText('Al terminar la prueba')).toBeVisible();
      expect(screen.queryByRole('button', { name: 'Plan gratis' })).not.toBeInTheDocument();
    });
  });
});
