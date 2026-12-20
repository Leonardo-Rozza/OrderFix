import { QueryClient } from '@tanstack/react-query';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { API, server } from '../../../test/server';
import type { AvisoPendiente } from '../types';
import { AvisosPendientesPage } from './AvisosPendientesPage';

const titles: string[] = [];
vi.mock('../../../layouts/DashboardLayout', () => ({
  DashboardLayout: ({ children, title }: { children: ReactNode; title?: string }) => {
    titles.push(title ?? '');
    return <>{children}</>;
  },
}));
vi.mock('../../../utils/toast', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../../utils/toast')>();
  return { ...original, showError: vi.fn(), showSuccess: vi.fn() };
});

const HOY = new Date('2026-12-19T15:00:00-03:00');

const fila = (parcial: Partial<AvisoPendiente> & Pick<AvisoPendiente, 'reparacionId'>): AvisoPendiente => ({
  numeroOrden: `ORD-2026-00${parcial.reparacionId}`,
  cliente: 'Juan Pérez',
  telefono: '1122334455',
  equipo: 'Apple iPhone 13',
  estado: 'COMPLETADO',
  motivo: 'SIN_AVISAR',
  desde: '2026-12-16T09:00:00',
  ultimoAviso: null,
  ...parcial,
});

const pagina = (content: AvisoPendiente[], extra: { number?: number; totalPages?: number; totalElements?: number } = {}) => ({
  content,
  page: {
    size: 20,
    number: extra.number ?? 0,
    totalElements: extra.totalElements ?? content.length,
    totalPages: extra.totalPages ?? (content.length === 0 ? 0 : 1),
  },
});

const WHATSAPP = {
  url: 'https://wa.me/5491122334455?text=Hola',
  telefono: '5491122334455',
  mensaje: 'Hola',
  linkSeguimiento: 'x',
};
const avisoRegistrado = (canal: 'WHATSAPP' | 'MANUAL') => ({
  aviso: { id: 90, estado: 'COMPLETADO', canal, fecha: '2026-12-19T14:30:00', usuario: 'Ana' },
  whatsapp: canal === 'WHATSAPP' ? WHATSAPP : null,
});

/** Lista en memoria que reacciona a POST y DELETE como el backend. */
const backend = (inicial: AvisoPendiente[]) => {
  let filas = [...inicial];
  const quitadas = new Map<number, AvisoPendiente>();
  const llamadas = { post: [] as unknown[], delete: [] as string[], get: [] as string[] };
  server.use(
    http.get(`${API}/reparaciones/avisos-pendientes`, ({ request }) => {
      const url = new URL(request.url);
      llamadas.get.push(url.search);
      const number = Number(url.searchParams.get('page') ?? 0);
      return HttpResponse.json(pagina(filas, { number }));
    }),
    http.post(`${API}/reparaciones/:id/avisos`, async ({ params, request }) => {
      const body = (await request.json()) as { canal: 'WHATSAPP' | 'MANUAL' };
      llamadas.post.push({ id: Number(params.id), ...body });
      const id = Number(params.id);
      const fila = filas.find((f) => f.reparacionId === id);
      if (fila) quitadas.set(90, fila);
      filas = filas.filter((f) => f.reparacionId !== id);
      return HttpResponse.json(avisoRegistrado(body.canal), { status: 201 });
    }),
    http.delete(`${API}/reparaciones/:id/avisos/:avisoId`, ({ params }) => {
      llamadas.delete.push(`${params.id}/${params.avisoId}`);
      const vuelve = quitadas.get(Number(params.avisoId));
      if (vuelve) filas = [vuelve, ...filas];
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return { llamadas, setFilas: (f: AvisoPendiente[]) => { filas = f; } };
};

const abrir = vi.fn();
const renderPage = (entrada = '/reparaciones/por-avisar') =>
  renderWithProviders(<AvisosPendientesPage />, {
    initialEntries: [entrada],
    queryClient: new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } }),
  });

describe('AvisosPendientesPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(HOY);
    titles.length = 0;
    abrir.mockReset();
    abrir.mockReturnValue({ location: { href: '' }, close: vi.fn() });
    vi.stubGlobal('open', abrir);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('titles the route and explains the list in one line', async () => {
    backend([]);
    renderPage();

    expect(await screen.findByRole('heading', { level: 1, name: 'Clientes por avisar' })).toBeVisible();
    expect(screen.getByText(/Les falta un aviso/)).toBeVisible();
    expect(titles).toContain('Clientes por avisar');
  });

  it('shows order, customer, device, state, reason and wait for each row, linked to the repair', async () => {
    backend([
      fila({ reparacionId: 1 }),
      fila({
        reparacionId: 2,
        cliente: 'Lucía Gómez',
        equipo: 'Samsung S21',
        motivo: 'RECORDAR_RETIRO',
        desde: '2026-12-19T08:00:00',
        ultimoAviso: '2026-12-10T10:00:00',
      }),
    ]);
    renderPage();

    const primera = (await screen.findByText('Juan Pérez')).closest('article')!;
    expect(within(primera).getByRole('link', { name: /ORD-2026-001/ })).toHaveAttribute('href', '/reparaciones/1');
    expect(within(primera).getByText('Apple iPhone 13')).toBeVisible();
    expect(within(primera).getByText('Completado')).toBeVisible();
    expect(within(primera).getByText('Todavía no le avisaste')).toBeVisible();
    expect(within(primera).getByText('Desde hace 3 días')).toBeVisible();

    const segunda = screen.getByText('Lucía Gómez').closest('article')!;
    expect(within(segunda).getByText('Le avisaste hace 9 días y no lo retiró')).toBeVisible();
    expect(within(segunda).getByText('Desde hoy')).toBeVisible();
  });

  it('shows nothing about money', async () => {
    backend([fila({ reparacionId: 1 })]);
    renderPage();
    await screen.findByText('Juan Pérez');
    expect(document.body.textContent).not.toMatch(/\$|saldo|cobr|precio|total/i);
  });

  it('disables WhatsApp with the reason visible when there is no phone, and keeps "Ya le avisé"', async () => {
    backend([fila({ reparacionId: 1, telefono: null })]);
    renderPage();

    const boton = await screen.findByRole('button', { name: /Avisar por WhatsApp/ });
    expect(boton).toBeDisabled();
    expect(screen.getByText('No tiene teléfono cargado.')).toBeVisible();
    expect(boton).toHaveAccessibleDescription('No tiene teléfono cargado.');
    expect(screen.getByRole('button', { name: /Ya le avisé/ })).toBeEnabled();
  });

  it('shows the empty message when nobody is pending', async () => {
    backend([]);
    renderPage();
    expect(await screen.findByText('No hay clientes por avisar')).toBeVisible();
  });

  it('shows a loading state, then an error with retry', async () => {
    let falla = true;
    server.use(http.get(`${API}/reparaciones/avisos-pendientes`, () =>
      falla
        ? HttpResponse.json({ code: 'X' }, { status: 500 })
        : HttpResponse.json(pagina([fila({ reparacionId: 1 })]))));
    renderPage();

    expect(screen.getByRole('status', { name: 'Cargando clientes por avisar' })).toBeInTheDocument();
    expect(await screen.findByText('No pudimos cargar los clientes por avisar.')).toBeVisible();

    falla = false;
    await userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Juan Pérez')).toBeVisible();
  });

  it('paginates through the URL', async () => {
    const { llamadas } = backend([fila({ reparacionId: 1 })]);
    server.use(http.get(`${API}/reparaciones/avisos-pendientes`, ({ request }) => {
      const number = Number(new URL(request.url).searchParams.get('page') ?? 0);
      llamadas.get.push(`page=${number}`);
      return HttpResponse.json(pagina([fila({ reparacionId: 10 + number, cliente: `Cliente ${number}` })], { number, totalPages: 3, totalElements: 41 }));
    }));
    const { router } = renderPage();

    expect(await screen.findByText('Cliente 0')).toBeVisible();
    await userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(await screen.findByText('Cliente 1')).toBeVisible();
    expect(router.state.location.search).toBe('?page=1');
  });

  it('does not strand the user on an empty page after the last row of the last page goes away', async () => {
    let filas = [fila({ reparacionId: 5, cliente: 'Último' })];
    const vistas: string[] = [];
    server.use(
      http.get(`${API}/reparaciones/avisos-pendientes`, ({ request }) => {
        const number = Number(new URL(request.url).searchParams.get('page') ?? 0);
        vistas.push(`page=${number}`);
        if (number === 1) return HttpResponse.json(pagina(filas, { number: 1, totalPages: filas.length ? 2 : 1, totalElements: filas.length + 20 }));
        return HttpResponse.json(pagina([fila({ reparacionId: 1, cliente: 'Primero' })], { number: 0, totalPages: filas.length ? 2 : 1, totalElements: filas.length + 1 }));
      }),
      http.post(`${API}/reparaciones/5/avisos`, () => {
        filas = [];
        return HttpResponse.json(avisoRegistrado('MANUAL'), { status: 201 });
      }),
    );
    const { router } = renderPage('/reparaciones/por-avisar?page=1');

    await userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).click(await screen.findByRole('button', { name: /Ya le avisé/ }));

    expect(await screen.findByText('Primero')).toBeVisible();
    await waitFor(() => expect(router.state.location.search).not.toContain('page=1'));
  });

  describe('recording', () => {
    it('records by hand, removes the row, announces it and moves focus to the notice', async () => {
      const { llamadas } = backend([fila({ reparacionId: 1 }), fila({ reparacionId: 2, cliente: 'Lucía Gómez' })]);
      renderPage();

      await userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
        .click(await screen.findByRole('button', { name: 'Ya le avisé a Juan Pérez' }));

      const aviso = await screen.findByRole('status');
      expect(aviso).toHaveTextContent('Marcamos que le avisaste a Juan Pérez.');
      expect(aviso).not.toHaveTextContent(/no la mandaste|no lo mandaste/i);
      expect(llamadas.post).toEqual([{ id: 1, canal: 'MANUAL' }]);
      expect(abrir).not.toHaveBeenCalled();
      await waitFor(() => expect(screen.queryByText('Juan Pérez', { selector: 'span, p, div' })).not.toBeInTheDocument());
      expect(screen.getByText('Lucía Gómez')).toBeVisible();
      expect(aviso).toHaveFocus();
    });

    it('records through WhatsApp, opens it with the returned URL and says the message may not have gone out', async () => {
      const { llamadas } = backend([fila({ reparacionId: 1 })]);
      const ventana = { location: { href: '' }, close: vi.fn() };
      abrir.mockReturnValue(ventana);
      renderPage();

      await userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
        .click(await screen.findByRole('button', { name: 'Avisar por WhatsApp a Juan Pérez' }));

      const aviso = await screen.findByRole('status');
      expect(aviso).toHaveTextContent('Marcamos que le avisaste a Juan Pérez.');
      expect(aviso).toHaveTextContent('Si no mandaste el mensaje, deshacelo.');
      expect(llamadas.post).toEqual([{ id: 1, canal: 'WHATSAPP' }]);
      expect(abrir).toHaveBeenCalledTimes(1);
      expect(ventana.location.href).toBe(WHATSAPP.url);
    });

    it('does not record twice when the button is hit twice', async () => {
      const { llamadas } = backend([fila({ reparacionId: 1 })]);
      renderPage();
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

      const boton = await screen.findByRole('button', { name: 'Avisar por WhatsApp a Juan Pérez' });
      await user.dblClick(boton);

      await screen.findByRole('status');
      expect(llamadas.post).toHaveLength(1);
      expect(abrir).toHaveBeenCalledTimes(1);
    });

    it('closes the blank tab and records nothing when the POST fails', async () => {
      backend([fila({ reparacionId: 1 })]);
      server.use(http.post(`${API}/reparaciones/1/avisos`, () =>
        HttpResponse.json({ status: 409, code: 'CLIENTE_SIN_TELEFONO', message: 'x' }, { status: 409 })));
      const ventana = { location: { href: '' }, close: vi.fn() };
      abrir.mockReturnValue(ventana);
      renderPage();

      await userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
        .click(await screen.findByRole('button', { name: 'Avisar por WhatsApp a Juan Pérez' }));

      await waitFor(() => expect(ventana.close).toHaveBeenCalled());
      expect(ventana.location.href).toBe('');
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
      expect(screen.getByText('Juan Pérez')).toBeVisible();
    });

    it('undoes with DELETE and the row comes back', async () => {
      const { llamadas } = backend([fila({ reparacionId: 1 })]);
      renderPage();
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

      await user.click(await screen.findByRole('button', { name: 'Ya le avisé a Juan Pérez' }));
      await user.click(await screen.findByRole('button', { name: 'Deshacer' }));

      expect(await screen.findByText('Juan Pérez')).toBeVisible();
      expect(llamadas.delete).toEqual(['1/90']);
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });

    it('lets the notice be closed without undoing', async () => {
      const { llamadas } = backend([fila({ reparacionId: 1 })]);
      renderPage();
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

      await user.click(await screen.findByRole('button', { name: 'Ya le avisé a Juan Pérez' }));
      await user.click(await screen.findByRole('button', { name: 'Cerrar aviso' }));

      expect(screen.queryByRole('status')).not.toBeInTheDocument();
      expect(llamadas.delete).toEqual([]);
    });
  });
});
