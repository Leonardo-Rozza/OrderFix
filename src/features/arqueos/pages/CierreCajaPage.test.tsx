import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { entrarComo } from '../../../test/entrarComo';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { API, server } from '../../../test/server';
import { authStore } from '../../../store/auth.store';
import type { Arqueo, CajaActual } from '../types';

const { funciones } = vi.hoisted(() => ({ funciones: { salidas: true, arqueos: true, soloLectura: false } }));
vi.mock('../../../layouts/DashboardLayout', () => ({ DashboardLayout: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('../../../api/queries/suscripcion.queries', () => ({ useFunciones: () => funciones }));

import { CierreCajaPage } from './CierreCajaPage';

const caja: CajaActual = {
  iniciado: true, desde: '2026-12-23T20:15:00', contadoPor: 'Leo', inicial: 10000, cobros: 45000.5, salidas: 5000, anulaciones: 0,
  esperado: 50000.5, salidasAnteriores: 0, diferenciaAcumulada: 0,
};
const sinIniciar: CajaActual = {
  iniciado: false, desde: null, contadoPor: null, inicial: null, cobros: null, salidas: null, anulaciones: null, esperado: null, salidasAnteriores: null,
  diferenciaAcumulada: null,
};
const cierre: Arqueo = {
  id: 9, tipo: 'CIERRE', desde: '2026-12-22T20:00:00', hasta: '2026-12-23T20:15:00', inicial: 8000, cobros: 30000, salidas: 2000, anulaciones: -1000,
  esperado: 35000, contado: 34500, diferencia: -500, dejado: 10000, nota: 'Faltó cambio', registradoPor: 'Leo', estado: 'ACTIVO',
  anuladoAt: null, anuladoPor: null, motivoAnulacion: null, puedeAnular: true,
};
const inicio: Arqueo = {
  ...cierre, id: 8, tipo: 'INICIO', desde: null, hasta: '2026-12-22T20:00:00', inicial: null, cobros: null, salidas: null, anulaciones: null,
  esperado: null, contado: 8000, diferencia: null, dejado: 8000, nota: null, puedeAnular: false,
};

let actual: CajaActual;
let lista: Arqueo[];
let enviados: { ruta: string; cuerpo: Record<string, unknown> }[];
const conflicto = (code: string, status = 409) => HttpResponse.json({ code, message: 'x' }, { status });
const alEnviar = (...respuestas: (() => Response)[]) => http.post(`${API}/arqueos`, async ({ request }) => {
  enviados.push({ ruta: 'cierre', cuerpo: await request.json() as Record<string, unknown> });
  return (respuestas[enviados.length - 1] ?? respuestas.at(-1))?.() ?? HttpResponse.json(cierre, { status: 201 });
});
const abrir = (ruta = '/salidas/cierre') => renderWithProviders(<CierreCajaPage />, { initialEntries: [ruta], routePath: '/salidas/cierre' });
const abrirCierre = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(await screen.findByRole('button', { name: 'Cerrar caja' }));
  return within(await screen.findByRole('dialog', { name: 'Cerrar caja' }));
};

beforeEach(() => {
  Object.assign(funciones, { salidas: true, arqueos: true, soloLectura: false });
  actual = caja;
  lista = [cierre, inicio];
  enviados = [];
  entrarComo('ROLE_ADMIN');
  server.use(
    http.get(`${API}/arqueos/actual`, () => HttpResponse.json(actual)),
    http.get(`${API}/arqueos`, () => HttpResponse.json({ content: lista, page: { number: 0, size: 20, totalElements: lista.length, totalPages: lista.length ? 1 : 0 } })),
    alEnviar(),
    http.post(`${API}/arqueos/inicio`, async ({ request }) => {
      enviados.push({ ruta: 'inicio', cuerpo: await request.json() as Record<string, unknown> });
      actual = caja;
      lista = [inicio];
      return HttpResponse.json(inicio, { status: 201 });
    }),
    http.post(`${API}/arqueos/:id/anulacion`, async ({ request, params }) => {
      enviados.push({ ruta: `anular ${String(params.id)}`, cuerpo: await request.json() as Record<string, unknown> });
      return HttpResponse.json({ ...cierre, estado: 'ANULADO' });
    }),
  );
});
afterEach(() => authStore.getState().logout());

describe('Cierre de caja: antes de empezar', () => {
  it('el titular ve cómo funciona y empieza con lo que hay ahora, aunque sea cero', async () => {
    actual = sinIniciar;
    lista = [];
    const user = userEvent.setup();
    abrir();
    expect(await screen.findByText(/sumamos los cobros en efectivo/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Cerrar caja' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Historial de cierres' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Empezar' }));
    const form = within(await screen.findByRole('dialog', { name: 'Empezar a usar el cierre de caja' }));
    await user.click(form.getByRole('button', { name: 'Empezar' }));
    expect(await form.findByText('Poné cuánto hay. Si no hay nada, poné 0')).toBeVisible();
    expect(enviados).toEqual([]);
    await user.type(form.getByLabelText(/¿Cuánto efectivo hay ahora\?/), '0');
    await user.click(form.getByRole('button', { name: 'Empezar' }));
    await waitFor(() => expect(enviados).toEqual([{ ruta: 'inicio', cuerpo: { operacionId: expect.any(String), contado: 0 } }]));
    expect(await screen.findByRole('button', { name: 'Cerrar caja' })).toBeVisible();
  });

  it('un empleado no puede empezar y se le dice quién', async () => {
    actual = sinIniciar;
    lista = [];
    entrarComo('ROLE_USER');
    abrir();
    expect(await screen.findByText(/Lo empieza un administrador/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Empezar' })).not.toBeInTheDocument();
  });
});

describe('Cierre de caja: la cuenta', () => {
  it('muestra cuánto tendría que haber y de dónde sale', async () => {
    actual = { ...caja, anulaciones: -300, esperado: 49700.5, salidasAnteriores: 1200 };
    abrir();
    const cuenta = await screen.findByRole('region', { name: 'Efectivo en la caja' });
    expect(cuenta).toHaveTextContent('$ 49.700,50');
    expect(cuenta).toHaveTextContent('$ 10.000');
    expect(cuenta).toHaveTextContent('+ $ 45.000,50');
    expect(cuenta).toHaveTextContent('− $ 5.000');
    expect(cuenta).toHaveTextContent('− $ 300');
    expect(cuenta).toHaveTextContent('$ 1.200');
  });

  it('sin anulaciones ni salidas viejas no agrega renglones en cero', async () => {
    abrir();
    const cuenta = await screen.findByRole('region', { name: 'Efectivo en la caja' });
    expect(cuenta).not.toHaveTextContent(/anulaciones/i);
    expect(cuenta).not.toHaveTextContent(/fecha anterior/i);
  });

  it('si da menos que cero explica que falta registrar algo', async () => {
    actual = { ...caja, salidas: 60000, esperado: -4999.5 };
    abrir();
    expect(await screen.findByText(/falta registrar un cobro/i)).toBeVisible();
  });

  it('avisa si no se pudo cargar y deja reintentar', async () => {
    server.use(http.get(`${API}/arqueos/actual`, () => HttpResponse.json({}, { status: 500 })));
    abrir();
    expect(await screen.findByText('No pudimos cargar la caja.')).toBeVisible();
  });
});

describe('Cierre de caja: cerrar', () => {
  it('dice si falta o sobra mientras se escribe y manda lo que estaba en pantalla', async () => {
    const user = userEvent.setup();
    abrir();
    const form = await abrirCierre(user);
    const contado = form.getByLabelText(/¿Cuánto efectivo contaste\?/);
    await user.type(contado, '50000,3');
    expect(form.getByRole('status')).toHaveTextContent('Faltan $ 0,20');
    await user.clear(contado);
    await user.type(contado, '50000,5');
    expect(form.getByRole('status')).toHaveTextContent('Coincide');
    await user.clear(contado);
    await user.type(contado, '51000,5');
    expect(form.getByRole('status')).toHaveTextContent('Sobran $ 1.000');
    await user.type(form.getByLabelText(/¿Qué pasó\?/), '  un cobro sin anotar ');
    await user.click(form.getByRole('button', { name: 'Cerrar caja' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(enviados).toEqual([{ ruta: 'cierre', cuerpo: { operacionId: expect.any(String), contado: 51000.5, nota: 'un cobro sin anotar', esperado: 50000.5 } }]);
  });

  it('puede dejar una parte: nunca más de lo contado, y avisa que no lo cargue dos veces', async () => {
    const user = userEvent.setup();
    abrir();
    const form = await abrirCierre(user);
    await user.type(form.getByLabelText(/¿Cuánto efectivo contaste\?/), '50000');
    await user.click(form.getByRole('radio', { name: 'Una parte' }));
    await user.click(form.getByRole('button', { name: 'Cerrar caja' }));
    expect(await form.findByText('Poné cuánto dejás. Si no dejás nada, poné 0')).toBeVisible();
    const dejado = form.getByLabelText(/¿Cuánto dejás\?/);
    await user.type(dejado, '60000');
    expect(await form.findByText('No puede ser más de lo que contaste')).toBeVisible();
    await user.clear(dejado);
    await user.type(dejado, '10000');
    expect(form.getByText(/Retirás \$\s40\.000/)).toHaveTextContent('No lo cargues después en Salidas');
    await user.click(form.getByRole('button', { name: 'Cerrar caja' }));
    await waitFor(() => expect(enviados.at(-1)?.cuerpo).toMatchObject({ contado: 50000, dejado: 10000 }));
  });

  it('si entró un movimiento mientras contaba, muestra el total nuevo y no pierde lo escrito', async () => {
    server.use(alEnviar(() => {
      actual = { ...caja, cobros: 46000.5, esperado: 51000.5 };
      return conflicto('ARQUEO_CAMBIO');
    }, () => HttpResponse.json(cierre, { status: 201 })));
    const user = userEvent.setup();
    abrir();
    const form = await abrirCierre(user);
    await user.type(form.getByLabelText(/¿Cuánto efectivo contaste\?/), '51000,5');
    await user.click(form.getByRole('button', { name: 'Cerrar caja' }));
    expect(await form.findByRole('alert')).toHaveTextContent(/Ahora tendría que haber \$\s51\.000,50/);
    expect(form.getByLabelText(/¿Cuánto efectivo contaste\?/)).toHaveValue('51.000,5');
    await user.click(form.getByRole('button', { name: 'Cerrar caja' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(enviados.map(({ cuerpo }) => cuerpo.esperado)).toEqual([50000.5, 51000.5]);
  });

  it('sin respuesta, al reintentar manda la misma operación y las mismas cifras', async () => {
    server.use(alEnviar(() => HttpResponse.error(), () => HttpResponse.json(cierre, { status: 201 })));
    const user = userEvent.setup();
    abrir();
    const form = await abrirCierre(user);
    await user.type(form.getByLabelText(/¿Cuánto efectivo contaste\?/), '50000,5');
    await user.click(form.getByRole('button', { name: 'Cerrar caja' }));
    expect(await form.findByRole('alert')).toHaveTextContent('si ya había entrado, no se repite');
    await user.click(form.getByRole('button', { name: 'Cerrar caja' }));
    await waitFor(() => expect(enviados).toHaveLength(2));
    expect(enviados[1]).toEqual(enviados[0]);
  });
});

describe('Cierre de caja: lo que faltó y vuelve', () => {
  beforeEach(() => { actual = { ...caja, diferenciaAcumulada: -500 }; });

  it('recuerda lo que falta y dice cómo se compensa', async () => {
    abrir();
    const cuenta = await screen.findByRole('region', { name: 'Efectivo en la caja' });
    expect(cuenta).toHaveTextContent('De los cierres anteriores faltan $ 500');
    expect(cuenta).toHaveTextContent('ponelo en la caja y cerrala de nuevo');
  });

  it('al contar dice si con esto queda compensado o cuánto sigue faltando', async () => {
    const user = userEvent.setup();
    abrir();
    const form = await abrirCierre(user);
    const contado = form.getByLabelText(/¿Cuánto efectivo contaste\?/);
    await user.type(contado, '50500,5');
    expect(form.getByRole('status')).toHaveTextContent('Sobran $ 500');
    expect(form.getByRole('status')).toHaveTextContent('Compensa lo que faltaba de los cierres anteriores.');
    await user.clear(contado);
    await user.type(contado, '50300,5');
    expect(form.getByRole('status')).toHaveTextContent('Sumando los cierres anteriores, faltan $ 200.');
    await user.clear(contado);
    await user.type(contado, '50000,5');
    expect(form.getByRole('status')).toHaveTextContent('Sumando los cierres anteriores, faltan $ 500.');
  });

  it('si antes sobró, lo dice sin pedir que se ponga nada', async () => {
    actual = { ...caja, diferenciaAcumulada: 300 };
    abrir();
    const cuenta = await screen.findByRole('region', { name: 'Efectivo en la caja' });
    expect(cuenta).toHaveTextContent('De los cierres anteriores sobran $ 300');
    expect(cuenta).not.toHaveTextContent('ponelo en la caja');
  });
});

describe('Cierre de caja: un empleado', () => {
  beforeEach(() => {
    entrarComo('ROLE_USER');
    lista = [cierre];
  });

  it('ve la cuenta y si falta o sobra, para volver a contar o explicarlo', async () => {
    const user = userEvent.setup();
    abrir();
    expect(await screen.findByRole('region', { name: 'Efectivo en la caja' })).toHaveTextContent('$ 50.000,50');
    expect(await screen.findByRole('region', { name: 'Tus cierres' })).toHaveTextContent('Faltan $ 500');
    const form = await abrirCierre(user);
    await user.type(form.getByLabelText(/¿Cuánto efectivo contaste\?/), '49900,5');
    expect(form.getByRole('status')).toHaveTextContent('Faltan $ 100');
    await user.type(form.getByLabelText(/¿Qué pasó\?/), 'di mal un vuelto');
    await user.click(form.getByRole('button', { name: 'Cerrar caja' }));
    await waitFor(() => expect(enviados).toHaveLength(1));
    expect(enviados[0].cuerpo).toEqual({ operacionId: expect.any(String), contado: 49900.5, nota: 'di mal un vuelto', esperado: 50000.5 });
  });

  it('no puede volver a empezar', async () => {
    abrir();
    await screen.findByRole('button', { name: 'Cerrar caja' });
    expect(screen.queryByRole('button', { name: /Empezar de nuevo/ })).not.toBeInTheDocument();
  });
});

describe('Cierre de caja: historial', () => {
  it('muestra el resultado de cada uno, y el detalle con toda la cuenta', async () => {
    const user = userEvent.setup();
    abrir();
    const fila = await screen.findByRole('button', { name: /Faltan/ });
    expect(fila).toHaveTextContent('$ 34.500');
    expect(screen.getByRole('button', { name: /Inicio/ })).not.toHaveTextContent(/Coincide|Faltan|Sobran/);
    await user.click(fila);
    const detalle = await screen.findByRole('dialog', { name: 'Cierre de caja' });
    expect(detalle).toHaveTextContent('$ 35.000');
    expect(detalle).toHaveTextContent('Faltan $ 500');
    expect(detalle).toHaveTextContent('$ 24.500');
    expect(detalle).toHaveTextContent('Faltó cambio');
  });

  it('se anula el último con su motivo; uno anterior explica por qué no', async () => {
    const user = userEvent.setup();
    abrir();
    await user.click(await screen.findByRole('button', { name: /Inicio/ }));
    const viejo = within(await screen.findByRole('dialog'));
    expect(viejo.getByText(/Solo se puede anular el último/)).toBeVisible();
    expect(viejo.queryByRole('button', { name: 'Anular' })).not.toBeInTheDocument();
    await user.click(viejo.getByText('Cerrar', { selector: 'button' }));
    await user.click(screen.getByRole('button', { name: /Faltan/ }));
    await user.click(await screen.findByRole('button', { name: 'Anular' }));
    const form = within(await screen.findByRole('dialog', { name: 'Anular cierre de caja' }));
    await user.type(form.getByLabelText(/Motivo/), 'conté mal');
    await user.click(form.getByRole('button', { name: 'Anular' }));
    await waitFor(() => expect(enviados).toEqual([{ ruta: 'anular 9', cuerpo: { motivo: 'conté mal' } }]));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('se puede empezar de nuevo, sabiendo qué se deja de contar', async () => {
    const user = userEvent.setup();
    abrir();
    await user.click(await screen.findByRole('button', { name: 'Empezar de nuevo' }));
    const form = within(await screen.findByRole('dialog', { name: 'Empezar de nuevo' }));
    expect(form.getByText(/deja de contarse/)).toBeVisible();
    await user.type(form.getByLabelText(/¿Cuánto efectivo hay ahora\?/), '7000');
    await user.click(form.getByRole('button', { name: 'Empezar de nuevo' }));
    await waitFor(() => expect(enviados.at(-1)).toMatchObject({ ruta: 'inicio', cuerpo: { contado: 7000 } }));
  });
});

describe('Cierre de caja: el plan', () => {
  it('sin PRO se consulta lo anterior y no se cierra; sin nada, se explica', async () => {
    Object.assign(funciones, { arqueos: false, soloLectura: true });
    const { unmount } = abrir();
    expect(await screen.findByText(/Cierre de caja es una sección PRO/)).toBeVisible();
    await userEvent.setup().click(await screen.findByRole('button', { name: /Faltan/ }));
    expect(within(await screen.findByRole('dialog')).queryByRole('button', { name: 'Anular' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cerrar caja' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Empezar de nuevo' })).not.toBeInTheDocument();
    unmount();
    funciones.soloLectura = false;
    abrir();
    expect(screen.getByRole('heading', { name: 'Cierre de caja es una función PRO' })).toBeVisible();
  });
});
