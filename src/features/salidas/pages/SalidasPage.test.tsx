import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { entrarComo } from '../../../test/entrarComo';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { API, server } from '../../../test/server';
import { authStore } from '../../../store/auth.store';
import type { Salida, SalidasResumen } from '../types';

const { funciones } = vi.hoisted(() => ({ funciones: { salidas: true, arqueos: true, soloLectura: false } }));
vi.mock('../../../layouts/DashboardLayout', () => ({ DashboardLayout: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('../../../api/queries/suscripcion.queries', () => ({ useFunciones: () => funciones }));

import { SalidasPage } from './SalidasPage';

const activa: Salida = {
  id: 7, fecha: '2026-12-23', monto: 18500.5, metodo: 'EFECTIVO', categoria: 'MERCADERIA', detalle: 'Módulo A32', registradaPor: 'Leo',
  registradaAt: '2026-12-24T11:05:00', estado: 'ACTIVA', anuladaAt: null, anuladaPor: null, motivoAnulacion: null, puedeAnular: true,
};
const anulada: Salida = {
  ...activa, id: 6, monto: 999, categoria: 'ENVIOS', detalle: null, estado: 'ANULADA', anuladaAt: '2026-12-24T12:00:00', anuladaPor: 'Leo',
  motivoAnulacion: 'Cargada dos veces', puedeAnular: false,
};
const resumen: SalidasResumen = {
  desde: '2026-12-01', hasta: '2026-12-24', total: 68500.5, cantidad: 2,
  porMetodo: { EFECTIVO: 68500.5, TRANSFERENCIA: 0, TARJETA: 0, MERCADOPAGO: 0, OTRO: 0 },
  porCategoria: { MERCADERIA: 18500.5, ENVIOS: 0, SERVICIOS: 0, SUELDOS: 0, RETIRO: 50000, OTRO: 0 },
};

let pedidos: Record<string, string>[] = [];
let resumenes: Record<string, string>[] = [];
let enviadas: Record<string, unknown>[] = [];
const listar = (salidas: Salida[]) => http.get(`${API}/salidas`, ({ request }) => {
  pedidos.push(Object.fromEntries(new URL(request.url).searchParams));
  return HttpResponse.json({ content: salidas, page: { number: 0, size: 20, totalElements: salidas.length, totalPages: 1 } });
});
const registrar = (...respuestas: (() => Response)[]) => http.post(`${API}/salidas`, async ({ request }) => {
  enviadas.push(await request.json() as Record<string, unknown>);
  return (respuestas[enviadas.length - 1] ?? respuestas.at(-1))?.() ?? HttpResponse.json(activa, { status: 201 });
});
const abrir = (ruta = '/salidas') => renderWithProviders(<SalidasPage />, { initialEntries: [ruta], routePath: '/salidas' });
const abrirFormulario = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(await screen.findByRole('button', { name: 'Registrar salida' }));
  return within(await screen.findByRole('dialog', { name: 'Registrar salida' }));
};

beforeEach(() => {
  Object.assign(funciones, { salidas: true, arqueos: true, soloLectura: false });
  pedidos = [];
  resumenes = [];
  enviadas = [];
  entrarComo('ROLE_ADMIN');
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-24T15:00:00Z'));
  server.use(listar([activa, anulada]), registrar(), http.get(`${API}/salidas/resumen`, ({ request }) => {
    resumenes.push(Object.fromEntries(new URL(request.url).searchParams));
    return HttpResponse.json(resumen);
  }));
});
afterEach(() => {
  vi.useRealTimers();
  authStore.getState().logout();
});

describe('Salidas: lista y resumen', () => {
  it('el titular ve las de este mes, con cuánto salió y en qué', async () => {
    abrir();
    const fila = await screen.findByRole('button', { name: /Módulo A32/ });
    expect(fila).toHaveTextContent('Mercadería y repuestos');
    expect(fila).toHaveTextContent('$ 18.500,50');
    expect(fila).toHaveTextContent('Leo');
    expect(screen.getByRole('button', { name: /Envíos.*Anulada/ })).toBeVisible();
    const total = await screen.findByRole('region', { name: 'Resumen de salidas' });
    expect(total).toHaveTextContent('$ 68.500,50');
    expect(total).toHaveTextContent('2 salidas, sin las anuladas');
    expect(within(total).getAllByRole('button').map((b) => b.textContent)).toEqual([
      expect.stringContaining('Mercadería y repuestos'), expect.stringContaining('Retiro del titular'),
    ]);
    expect(pedidos).toEqual([{ desde: '2026-12-01', hasta: '2026-12-24', page: '0', size: '20' }]);
    expect(resumenes).toEqual([{ desde: '2026-12-01', hasta: '2026-12-24' }]);
  });

  it('tocar una categoría filtra la lista y se puede sacar', async () => {
    const user = userEvent.setup();
    abrir();
    const total = await screen.findByRole('region', { name: 'Resumen de salidas' });
    await user.click(within(total).getByRole('button', { name: /Retiro del titular/ }));
    await waitFor(() => expect(pedidos.at(-1)).toMatchObject({ categoria: 'RETIRO', page: '0' }));
    expect(within(total).getByRole('button', { name: /Retiro del titular/ })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Ver todas' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Ver todas' })).not.toBeInTheDocument());
  });

  it('un link con basura no rompe nada: vuelve a este mes', async () => {
    abrir('/salidas?desde=2026-13-45&hasta=ayer&categoria=VACACIONES&page=-3');
    await waitFor(() => expect(pedidos.at(-1)).toEqual({ desde: '2026-12-01', hasta: '2026-12-24', page: '0', size: '20' }));
  });

  it('un empleado ve solo las suyas de hoy: sin total, sin fechas y sin pedirlos', async () => {
    entrarComo('ROLE_USER');
    abrir('/salidas?desde=2026-01-01&hasta=2026-01-31&categoria=RETIRO');
    expect(await screen.findByText('Ves tus salidas de hoy. El resto las ve un administrador.')).toBeVisible();
    await screen.findByRole('button', { name: /Módulo A32/ });
    expect(pedidos.at(-1)).toEqual({ page: '0', size: '20' });
    expect(resumenes).toEqual([]);
    expect(screen.queryByRole('region', { name: 'Resumen de salidas' })).not.toBeInTheDocument();
  });

  it('sin PRO se consulta lo anterior y no se registra; sin nada, se explica', async () => {
    funciones.salidas = false;
    funciones.soloLectura = true;
    const { unmount } = abrir();
    expect(await screen.findByText(/Salidas es una sección PRO/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Registrar salida' })).not.toBeInTheDocument();
    await userEvent.setup().click(await screen.findByRole('button', { name: /Módulo A32/ }));
    expect(within(screen.getByRole('dialog')).queryByRole('button', { name: 'Anular salida' })).not.toBeInTheDocument();
    unmount();
    funciones.soloLectura = false;
    abrir();
    expect(screen.getByRole('heading', { name: 'Salidas es una función PRO' })).toBeVisible();
  });

  it('lleva al cierre de caja, y con un servidor que no lo tiene no lo ofrece', async () => {
    const { unmount } = abrir();
    const secciones = within(screen.getByRole('navigation', { name: 'Secciones de Salidas' }));
    expect(secciones.getByRole('link', { name: 'Salidas' })).toHaveAttribute('aria-current', 'page');
    expect(secciones.getByRole('link', { name: 'Cierre de caja' })).toHaveAttribute('href', '/salidas/cierre');
    unmount();
    funciones.arqueos = false;
    abrir();
    expect(await screen.findByRole('button', { name: 'Registrar salida' })).toBeVisible();
    expect(screen.queryByRole('navigation', { name: 'Secciones de Salidas' })).not.toBeInTheDocument();
  });

  it('avisa si no se pudo cargar y deja reintentar', async () => {
    server.use(http.get(`${API}/salidas`, () => HttpResponse.json({}, { status: 500 })));
    abrir();
    expect(await screen.findByText('No pudimos cargar las salidas.')).toBeVisible();
    server.use(listar([activa]));
    await userEvent.setup().click(screen.getByRole('button', { name: /reintentar/i }));
    expect(await screen.findByRole('button', { name: /Módulo A32/ })).toBeVisible();
  });
});

describe('Salidas: registrar', () => {
  it('manda lo cargado una sola vez y vuelve a leer la lista', async () => {
    const user = userEvent.setup();
    abrir();
    const form = await abrirFormulario(user);
    await user.type(form.getByLabelText(/¿Cuánto salió\?/), '18500,5');
    await user.click(form.getByRole('radio', { name: 'Mercadería y repuestos' }));
    expect(form.getByText(/no suma stock/i)).toBeVisible();
    await user.click(form.getByRole('radio', { name: 'Efectivo' }));
    await user.type(form.getByLabelText(/Detalle/), '  Módulo A32 ');
    const lecturas = pedidos.length;
    await user.click(form.getByRole('button', { name: 'Registrar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(enviadas).toEqual([{
      operacionId: expect.any(String), monto: 18500.5, categoria: 'MERCADERIA', metodo: 'EFECTIVO', detalle: 'Módulo A32', fecha: '2026-12-24',
    }]);
    await waitFor(() => expect(pedidos.length).toBeGreaterThan(lecturas));
  });

  it('marca todo lo que falta junto y no manda nada', async () => {
    const user = userEvent.setup();
    abrir();
    const form = await abrirFormulario(user);
    await user.click(form.getByRole('radio', { name: 'Otro gasto' }));
    await user.click(form.getByRole('button', { name: 'Registrar' }));
    expect(await form.findByText('Poné el monto')).toBeVisible();
    expect(form.getByText('Elegí cómo se pagó')).toBeVisible();
    expect(form.getByText('Contá en qué se gastó')).toBeVisible();
    await user.type(form.getByLabelText(/¿Cuánto salió\?/), '0');
    expect(await form.findByText('Poné el monto')).toBeVisible();
    expect(enviadas).toEqual([]);
  });

  it.each([
    ['31/12/2026', 'No puede ser un día que todavía no llegó'],
    ['23/12/2025', 'Puede ser de hasta 12 meses atrás'],
    ['31/02/2026', 'Esa fecha no existe'],
  ])('con la fecha %s explica qué pasa', async (fecha, mensaje) => {
    const user = userEvent.setup();
    abrir();
    const form = await abrirFormulario(user);
    await user.clear(form.getByRole('textbox', { name: /Fecha/ }));
    await user.type(form.getByRole('textbox', { name: /Fecha/ }), fecha);
    await user.click(form.getByRole('button', { name: 'Registrar' }));
    expect(await form.findByText(mensaje)).toBeVisible();
    expect(enviadas).toEqual([]);
  });

  it('si no se sabe si entró, reintentar manda la misma identidad', async () => {
    server.use(registrar(() => HttpResponse.error(), () => HttpResponse.json(activa, { status: 201 })));
    const user = userEvent.setup();
    abrir();
    const form = await abrirFormulario(user);
    await user.type(form.getByLabelText(/¿Cuánto salió\?/), '500');
    await user.click(form.getByRole('radio', { name: 'Envíos' }));
    await user.click(form.getByRole('radio', { name: 'Efectivo' }));
    await user.click(form.getByRole('button', { name: 'Registrar' }));
    expect(await form.findByText(/si ya había entrado, no se repite/)).toBeVisible();
    await user.click(form.getByRole('button', { name: 'Registrar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(enviadas).toHaveLength(2);
    expect(enviadas[1]).toEqual(enviadas[0]);
  });

  it('explica el rechazo del servidor sin perder lo cargado', async () => {
    server.use(registrar(() => HttpResponse.json({ code: 'SALIDA_OPERACION_CONFLICTO', message: 'x' }, { status: 409 })));
    const user = userEvent.setup();
    abrir();
    const form = await abrirFormulario(user);
    await user.type(form.getByLabelText(/¿Cuánto salió\?/), '500');
    await user.click(form.getByRole('radio', { name: 'Envíos' }));
    await user.click(form.getByRole('radio', { name: 'Efectivo' }));
    await user.click(form.getByRole('button', { name: 'Registrar' }));
    expect(await form.findByText(/ya se había registrado con otros datos/)).toBeVisible();
    expect(form.getByLabelText(/¿Cuánto salió\?/)).toHaveValue('500');
  });

  it('un empleado no elige fecha, sueldos ni retiros, y se le dice por qué', async () => {
    entrarComo('ROLE_USER');
    const user = userEvent.setup();
    abrir();
    const form = await abrirFormulario(user);
    expect(form.queryByRole('radio', { name: 'Sueldos y adelantos' })).not.toBeInTheDocument();
    expect(form.queryByRole('radio', { name: 'Retiro del titular' })).not.toBeInTheDocument();
    expect(form.getByText('Los sueldos y los retiros los registra el titular del taller.')).toBeVisible();
    expect(form.queryByRole('textbox', { name: /Fecha/ })).not.toBeInTheDocument();
    await user.type(form.getByLabelText(/¿Cuánto salió\?/), '500');
    await user.click(form.getByRole('radio', { name: 'Envíos' }));
    await user.click(form.getByRole('radio', { name: 'Transferencia' }));
    await user.click(form.getByRole('button', { name: 'Registrar' }));
    await waitFor(() => expect(enviadas).toHaveLength(1));
    expect(enviadas[0]).toEqual({ operacionId: expect.any(String), monto: 500, categoria: 'ENVIOS', metodo: 'TRANSFERENCIA' });
  });
});

describe('Salidas: anular', () => {
  it('pide el motivo y lo manda', async () => {
    const anulaciones: unknown[] = [];
    server.use(http.post(`${API}/salidas/7/anulacion`, async ({ request }) => {
      anulaciones.push(await request.json());
      return HttpResponse.json({ ...activa, estado: 'ANULADA' });
    }));
    const user = userEvent.setup();
    abrir();
    await user.click(await screen.findByRole('button', { name: /Módulo A32/ }));
    await user.click(screen.getByRole('button', { name: 'Anular salida' }));
    const dialogo = within(await screen.findByRole('dialog', { name: 'Anular salida' }));
    await user.click(dialogo.getByRole('button', { name: 'Anular salida' }));
    expect(await dialogo.findByText('Contá por qué se anula')).toBeVisible();
    await user.type(dialogo.getByLabelText(/Motivo/), 'La cargué dos veces');
    await user.click(dialogo.getByRole('button', { name: 'Anular salida' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(anulaciones).toEqual([{ motivo: 'La cargué dos veces' }]);
  });

  it('una anulada dice quién y por qué; la que ya no se puede anular dice qué hacer', async () => {
    const user = userEvent.setup();
    server.use(listar([{ ...activa, puedeAnular: false }, anulada]));
    abrir();
    await user.click(await screen.findByRole('button', { name: /Envíos.*Anulada/ }));
    expect(screen.getByText('Motivo: Cargada dos veces')).toBeVisible();
    await user.click(screen.getByText('Cerrar', { selector: 'button' }));
    await user.click(screen.getByRole('button', { name: /Módulo A32/ }));
    expect(screen.getByText('Pasaron más de 10 minutos. Pedile a un administrador que la anule.')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Anular salida' })).not.toBeInTheDocument();
  });
});
