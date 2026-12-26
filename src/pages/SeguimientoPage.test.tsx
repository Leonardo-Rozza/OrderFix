import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { formatMoney } from '../utils/format';
import { queryKeys } from '../api/queryKeys';
import { authStore } from '../store/auth.store';
import { useThemeStore } from '../store/theme.store';
import { API, server } from '../test/server';
import type { Perfil, SeguimientoActivo } from '../types';
import { SeguimientoPage } from './SeguimientoPage';

const tracking = (id = 1): SeguimientoActivo => ({
  codigo: 'ABC123', finalizada: false, estado: 'PRESUPUESTADO', marca: 'Samsung', modelo: 'S21', taller: 'Taller',
  tallerTelefono: '+54 9 11 4567-8900',
  fechaIngreso: '2026-09-01', fechaEstimadaEntrega: null,
  presupuesto: {
    id, estado: 'PENDIENTE', tipo: 'ORIGINAL',
    items: [{ descripcion: `Reparación ${id}`, cantidad: 1, precioUnitario: 12000, tipoItem: 'MANO_DE_OBRA', calidad: null }],
    total: 12000, manoDeObraTotal: 12000, repuestosTotal: 0, validezDias: 7,
    validoHasta: null, vencido: false, observaciones: null, fechaRespuesta: null,
  },
});

const renderPage = (perfil?: Perfil) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  if (perfil) client.setQueryData(queryKeys.perfil.all, perfil);

  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/seguimiento/ABC123']}>
        <Routes>
          <Route path="/seguimiento/:codigo" element={<SeguimientoPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...view, client };
};

describe('SeguimientoPage — tema', () => {
  it('usa el tema del dispositivo del cliente y no el elegido en el panel', () => {
    act(() => useThemeStore.getState().setPreference('dark'));
    server.use(http.get(`${API}/seguimiento/ABC123`, () => HttpResponse.json(tracking())));
    const { unmount } = renderPage();
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
    unmount();
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    act(() => useThemeStore.getState().setPreference('system'));
  });
});

describe('SeguimientoPage — identidad pública', () => {
  afterEach(() => authStore.getState().logout());

  it.each([
    'CelExpress',
    'Servicio Técnico Integral del Centro y Sucursales Asociadas',
  ])('muestra el taller del presupuesto %s aunque haya una sesión de otro taller', async (taller) => {
    const perfil: Perfil = {
      usuario: { id: 99, username: 'Ana Administradora', email: 'ana@otro-taller.test', role: 'ADMIN', emailVerificado: true },
      taller: { id: 99, nombre: 'Otro taller de la sesión', telefono: null },
    };
    const payload = btoa(JSON.stringify({
      sid: 'test-session', auth_time: 1, iat: 1,
      sub: perfil.usuario.email, tallerId: perfil.taller.id, role: 'ROLE_ADMIN',
      exp: Math.floor(Date.now() / 1000) + 3600,
    })).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
    authStore.getState().login(`eyJhbGciOiJIUzI1NiJ9.${payload}.firma-test`, perfil.usuario.email);

    const seguimiento = { ...tracking(), taller };
    server.use(http.get(`${API}/seguimiento/ABC123`, ({ request }) => {
      expect(request.headers.get('Authorization')).toBeNull();
      return HttpResponse.json(seguimiento);
    }));

    renderPage(perfil);

    expect(await screen.findByText(taller)).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Samsung S21' })).toBeVisible();
    expect(screen.getByText('1× Reparación 1')).toBeVisible();
    expect(screen.queryByText(perfil.taller.nombre)).not.toBeInTheDocument();
    expect(screen.queryByText(perfil.usuario.username)).not.toBeInTheDocument();
    expect(screen.queryByText('MVGR Reparaciones')).not.toBeInTheDocument();
  });
});

describe('SeguimientoPage — presupuesto sin desglose', () => {
  it('el cliente ve solo el total', async () => {
    const seguimiento = tracking();
    seguimiento.presupuesto = {
      ...seguimiento.presupuesto!, total: 50000, manoDeObraTotal: 0,
      items: [{ descripcion: 'Precio total', cantidad: 1, precioUnitario: 50000, tipoItem: 'SIN_DESGLOSE', calidad: null }],
    };
    server.use(http.get(`${API}/seguimiento/ABC123`, () => HttpResponse.json(seguimiento)));
    renderPage();

    expect(await screen.findAllByText(/50\.000/)).toHaveLength(1);
    expect(screen.getByText('Total')).toBeVisible();
    expect(screen.queryByText(/Precio total/)).not.toBeInTheDocument();
  });
});

describe('SeguimientoPage — errores públicos', () => {
  it('respeta Retry-After ante 429 y no lo presenta como código inexistente', async () => {
    server.use(
      http.get(`${API}/seguimiento/ABC123`, () =>
        new HttpResponse(null, { status: 429, headers: { 'Retry-After': '5' } }),
      ),
    );

    renderPage();

    expect(await screen.findByText('Demasiadas consultas')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reintentá en 5 s' })).toBeDisabled();
    expect(screen.queryByText('Código no encontrado')).not.toBeInTheDocument();
  });

  it('distingue un 404 de un error transitorio', async () => {
    server.use(
      http.get(`${API}/seguimiento/ABC123`, () => new HttpResponse(null, { status: 404 })),
    );
    renderPage();

    expect(await screen.findByText('Código no encontrado')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Volver a intentar' })).not.toBeInTheDocument();
  });

  it('permite reintentar un error inesperado', async () => {
    server.use(
      http.get(`${API}/seguimiento/ABC123`, () => new HttpResponse(null, { status: 500 })),
    );
    renderPage();

    expect(await screen.findByText('No pudimos consultar el seguimiento')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Volver a intentar' })).toBeEnabled();
  });
});


const confirmAnswer = async (label: string) => {
  await userEvent.click(await screen.findByRole('button', { name: label }));
  await userEvent.click(await screen.findByRole('button', { name: 'Confirmar' }));
};

describe('SeguimientoPage — confirmación de la respuesta', () => {
  it.each([
    ['ORIGINAL', 'Aprobar presupuesto', `Vas a aprobar el presupuesto por ${formatMoney(12000)}. El taller sigue con la reparación.`],
    ['ADICIONAL', 'Aprobar presupuesto', `Vas a aprobar el presupuesto por ${formatMoney(12000)}. El taller sigue con la reparación.`],
    ['ORIGINAL', 'Rechazar', 'Si lo rechazás, el taller no repara el equipo y te avisa cuando lo puedas retirar.'],
    ['ADICIONAL', 'Rechazar', 'Si lo rechazás, el taller sigue solo con lo que ya aprobaste.'],
  ] as const)('%s: %s pide confirmar y no envía hasta confirmar', async (tipo, label, message) => {
    const bodies: unknown[] = [];
    server.use(
      http.get(`${API}/seguimiento/ABC123`, () => {
        const data = tracking();
        data.presupuesto!.tipo = tipo;
        return HttpResponse.json(data);
      }),
      http.post(`${API}/seguimiento/ABC123/presupuesto/:accion`, async ({ request }) => {
        bodies.push(await request.json());
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: label }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(message.replace(/\s+/g, ' '))).toBeVisible();
    expect(bodies).toEqual([]);

    await userEvent.click(within(dialog).getByRole('button', { name: 'Volver' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(bodies).toEqual([]);

    await userEvent.click(screen.getByRole('button', { name: label }));
    await userEvent.click(await screen.findByRole('button', { name: 'Confirmar' }));
    await waitFor(() => expect(bodies).toEqual([{ presupuestoId: 1 }]));
  });
});

describe('SeguimientoPage — respuesta al presupuesto visualizado', () => {
  it.each([
    ['aprobar', 'Aprobar presupuesto'],
    ['rechazar', 'Rechazar'],
  ])('envía el ID visualizado al %s y conserva el éxito', async (accion, label) => {
    const bodies: unknown[] = [];
    let answered = false;
    server.use(
      http.get(`${API}/seguimiento/ABC123`, () => {
        const data = tracking();
        if (answered) data.presupuesto!.estado = accion === 'aprobar' ? 'APROBADO' : 'RECHAZADO';
        return HttpResponse.json(data);
      }),
      http.post(`${API}/seguimiento/ABC123/presupuesto/${accion}`, async ({ request }) => {
        bodies.push(await request.json());
        expect(request.headers.get('Authorization')).toBeNull();
        answered = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderPage();
    await confirmAnswer(label);
    await waitFor(() => expect(bodies).toEqual([{ presupuestoId: 1 }]));
    await waitFor(() => expect(screen.queryByRole('button', { name: label })).not.toBeInTheDocument());
  });

  it.each([false, true])('exige otra decisión tras actualizar; falla de actualización: %s', async (failsRefresh) => {
    const bodies: unknown[] = [];
    let reads = 0;
    let releaseRefresh!: () => void;
    const refreshBarrier = new Promise<void>((resolve) => { releaseRefresh = resolve; });
    server.use(
      http.get(`${API}/seguimiento/ABC123`, async () => {
        reads += 1;
        if (reads === 1) return HttpResponse.json(tracking());
        if (reads === 2) {
          await refreshBarrier;
          if (failsRefresh) return new HttpResponse(null, { status: 503 });
        }
        return HttpResponse.json(tracking(2));
      }),
      http.post(`${API}/seguimiento/ABC123/presupuesto/:accion`, async ({ request }) => {
        bodies.push(await request.json());
        return bodies.length === 1
          ? HttpResponse.json({ code: 'PRESUPUESTO_DESACTUALIZADO' }, { status: 409 })
          : new HttpResponse(null, { status: 204 });
      }),
    );
    renderPage();
    await confirmAnswer('Aprobar presupuesto');
    await waitFor(() => expect(reads).toBe(2));
    expect(screen.getByRole('button', { name: 'Aprobar presupuesto' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Rechazar' })).toBeDisabled();
    expect(screen.getByText('Todavía no podés responder: estamos actualizando el presupuesto.')).toBeVisible();
    expect(bodies).toEqual([{ presupuestoId: 1 }]);
    releaseRefresh();
    if (failsRefresh) {
      const retry = await screen.findByRole('button', { name: 'Actualizar presupuesto' });
      expect(screen.getByRole('button', { name: 'Aprobar presupuesto' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Rechazar' })).toBeDisabled();
      expect(screen.getByText(/No se pudo actualizar el presupuesto/)).toBeVisible();
      expect(screen.getByText('Para responder, primero actualizá el presupuesto.')).toBeVisible();
      await userEvent.click(retry);
    }
    expect(await screen.findByText('1× Reparación 2')).toBeVisible();
    expect(screen.getByText(/El taller cambió el presupuesto/)).toBeVisible();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Rechazar' })).toBeEnabled());
    expect(screen.queryByText(/Todavía no podés responder|Para responder, primero/)).not.toBeInTheDocument();
    expect(bodies).toEqual([{ presupuestoId: 1 }]);
    await confirmAnswer('Rechazar');
    await waitFor(() => expect(bodies).toEqual([{ presupuestoId: 1 }, { presupuestoId: 2 }]));
  });

  it('conserva el presupuesto y permite una decisión manual después de un error ordinario', async () => {
    const bodies: unknown[] = [];
    server.use(
      http.get(`${API}/seguimiento/ABC123`, () => HttpResponse.json(tracking())),
      http.post(`${API}/seguimiento/ABC123/presupuesto/aprobar`, async ({ request }) => {
        bodies.push(await request.json());
        return new HttpResponse(null, { status: 500 });
      }),
    );
    renderPage();
    await confirmAnswer('Aprobar presupuesto');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Aprobar presupuesto' })).toBeEnabled());
    expect(screen.queryByText(/El taller cambió el presupuesto/)).not.toBeInTheDocument();
    await confirmAnswer('Aprobar presupuesto');
    await waitFor(() => expect(bodies).toEqual([{ presupuestoId: 1 }, { presupuestoId: 1 }]));
  });
});


it.each([
  [404, 'Código no encontrado'],
  [429, 'Demasiadas consultas'],
  [500, 'No pudimos consultar el seguimiento'],
])('conserva el error de consulta %s después de recuperar un presupuesto actualizado', async (status, message) => {
  let reads = 0;
  server.use(
    http.get(`${API}/seguimiento/ABC123`, () => {
      reads += 1;
      return reads < 3
        ? HttpResponse.json(tracking(reads))
        : new HttpResponse(null, { status, headers: { 'Retry-After': '5' } });
    }),
    http.post(`${API}/seguimiento/ABC123/presupuesto/aprobar`, () =>
      HttpResponse.json({ code: 'PRESUPUESTO_DESACTUALIZADO' }, { status: 409 }),
    ),
  );
  const { client } = renderPage();
  await confirmAnswer('Aprobar presupuesto');
  await screen.findByText('1× Reparación 2');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Aprobar presupuesto' })).toBeEnabled());
  await act(async () => { await client.invalidateQueries({ queryKey: queryKeys.seguimiento.byCodigo('ABC123') }); });
  expect(await screen.findByText(message)).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Aprobar presupuesto' })).not.toBeInTheDocument();
});


const serveTracking = (data: object, status = 200) =>
  server.use(http.get(`${API}/seguimiento/ABC123`, () => HttpResponse.json(data, { status })));

describe('SeguimientoPage — contacto con el taller', () => {
  it('ofrece WhatsApp con el código de la reparación y llamar', async () => {
    serveTracking(tracking());
    renderPage();

    const whatsapp = await screen.findByRole('link', { name: 'Escribile al taller por WhatsApp' });
    const href = new URL(whatsapp.getAttribute('href')!);
    expect(href.origin + href.pathname).toBe('https://wa.me/5491145678900');
    expect(href.searchParams.get('text')).toContain('ABC123');
    expect(screen.getByRole('link', { name: 'Llamar' })).toHaveAttribute('href', 'tel:+5491145678900');
  });

  it('explica que el taller no cargó teléfono, sin botones muertos', async () => {
    serveTracking({ ...tracking(), tallerTelefono: null });
    renderPage();

    expect(await screen.findByText(/no cargó un teléfono/)).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Escribile al taller por WhatsApp' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Llamar' })).not.toBeInTheDocument();
  });

  it('muestra solo el cierre y el contacto cuando la reparación ya terminó', async () => {
    serveTracking({ codigo: 'ABC123', finalizada: true, taller: 'Taller', tallerTelefono: '1145678900' });
    renderPage();

    expect(await screen.findByText('Esta reparación ya terminó')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Escribile al taller por WhatsApp' })).toBeVisible();
    expect(screen.queryByText('Estado de la reparación')).not.toBeInTheDocument();
    expect(screen.queryByText('Presupuesto')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Samsung/ })).not.toBeInTheDocument();
  });
});

describe('SeguimientoPage — página privada', () => {
  it('pide no indexar ni enviar referrer mientras está montada y lo limpia al salir', async () => {
    serveTracking(tracking());
    const { unmount } = renderPage();
    await screen.findByRole('heading', { name: 'Samsung S21' });

    expect(document.querySelector('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
    expect(document.querySelector('meta[name="referrer"]')).toHaveAttribute('content', 'no-referrer');
    expect(document.title).toBe('Seguimiento · Taller');

    unmount();
    expect(document.querySelector('meta[name="robots"]')).toBeNull();
    expect(document.querySelector('meta[name="referrer"]')).toBeNull();
    expect(document.title).not.toContain('Seguimiento ·');
  });
});

describe('SeguimientoPage — claridad del estado', () => {
  it('marca el paso actual, indica fecha a confirmar y usa voseo', async () => {
    serveTracking(tracking());
    renderPage();

    await screen.findByRole('heading', { name: 'Samsung S21' });
    const items = screen.getAllByRole('listitem');
    const current = items.filter((li) => li.getAttribute('aria-current') === 'step');
    expect(current).toHaveLength(1);
    expect(current[0]).toHaveTextContent('En revisión');
    expect(screen.getByText('A confirmar')).toBeVisible();
  });

  it.each([
    ['NO_REPARABLE', /no se pudo reparar/i],
    ['LISTO_SIN_REPARAR', /sin reparar/i],
    ['ESPERANDO_REPUESTO', /espera que llegue un repuesto/i],
    ['ESPERANDO_ADICIONAL', /espera tu respuesta/i],
  ] as const)('%s explica qué pasa con el equipo', async (estado, texto) => {
    serveTracking({ ...tracking(), estado, presupuesto: null });
    renderPage();

    expect(await screen.findByTestId('estado-nota')).toHaveTextContent(texto);
  });

  it.each(['NO_REPARABLE', 'LISTO_SIN_REPARAR'] as const)('%s no ilumina "Listo para retirar" como si estuviera reparado', async (estado) => {
    serveTracking({ ...tracking(), estado, presupuesto: null });
    renderPage();

    await screen.findByTestId('estado-nota');
    const current = screen.getAllByRole('listitem').find((li) => li.getAttribute('aria-current') === 'step');
    expect(current).toHaveTextContent(/sin reparar|No se pudo reparar/);
    expect(current).not.toHaveTextContent('Listo para retirar');
  });

  it('un equipo reparado sigue mostrando "Listo para retirar"', async () => {
    serveTracking({ ...tracking(), estado: 'COMPLETADO', presupuesto: null });
    renderPage();

    expect(await screen.findByText('Listo para retirar')).toBeVisible();
  });
});

describe('SeguimientoPage — respuesta registrada', () => {
  it.each([
    ['APROBADO', 'ORIGINAL', /Presupuesto aprobado el 18\/12 a las 14:30/, /sigue con la reparación/],
    ['RECHAZADO', 'ORIGINAL', /Presupuesto rechazado el 18\/12 a las 14:30/, /no repara el equipo/],
    ['RECHAZADO', 'ADICIONAL', /Presupuesto rechazado el 18\/12 a las 14:30/, /solo con lo que ya aprobaste/],
  ] as const)('%s %s deja el registro y el paso siguiente en la página', async (estado, tipo, decidido, siguiente) => {
    const data = tracking();
    Object.assign(data.presupuesto!, { estado, tipo, fechaRespuesta: '2026-12-18T14:30:00' });
    serveTracking(data);
    renderPage();

    const bloque = await screen.findByTestId('respuesta-registrada');
    expect(bloque).toHaveTextContent(decidido);
    expect(bloque).toHaveTextContent(siguiente);
  });

  it('aparece tras responder y no depende del aviso', async () => {
    let answered = false;
    server.use(
      http.get(`${API}/seguimiento/ABC123`, () => {
        const data = tracking();
        if (answered) Object.assign(data.presupuesto!, { estado: 'APROBADO', fechaRespuesta: '2026-12-18T14:30:00' });
        return HttpResponse.json(data);
      }),
      http.post(`${API}/seguimiento/ABC123/presupuesto/aprobar`, () => {
        answered = true;
        return HttpResponse.json({});
      }),
    );
    renderPage();
    await confirmAnswer('Aprobar presupuesto');

    expect(await screen.findByTestId('respuesta-registrada')).toHaveTextContent(/aprobado el 18\/12 a las 14:30/);
  });
});

describe('SeguimientoPage — conflictos de respuesta', () => {
  it.each([
    ['PRESUPUESTO_YA_RESPONDIDO', /ya tenía otra respuesta/],
    ['PRESUPUESTO_NO_RESPONDIBLE', /ya no puede tomar esta respuesta/],
    ['REPARACION_CERRADA', /reparación ya está cerrada/],
  ])('%s se explica en la página y apunta al contacto', async (code, mensaje) => {
    server.use(
      http.get(`${API}/seguimiento/ABC123`, () => HttpResponse.json(tracking())),
      http.post(`${API}/seguimiento/ABC123/presupuesto/aprobar`, () =>
        HttpResponse.json({ code }, { status: 409 }),
      ),
    );
    renderPage();
    await confirmAnswer('Aprobar presupuesto');

    const alerta = await screen.findByRole('alert');
    expect(alerta).toHaveTextContent(mensaje);
    expect(alerta).toHaveTextContent(/botones de contacto/);
    expect(screen.getByRole('link', { name: 'Escribile al taller por WhatsApp' })).toBeVisible();
  });
});
