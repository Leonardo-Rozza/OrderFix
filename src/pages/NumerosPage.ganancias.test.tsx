import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { http, HttpResponse } from 'msw';
import { renderWithProviders } from '../test/renderWithProviders';
import { server, API } from '../test/server';
import { formatMoney } from '../utils/format';

/** jest-dom colapsa los espacios del DOM; el formato argentino usa uno que no se parte. */
const plata = (valor: number) => formatMoney(valor).replace(/\s/g, ' ');

const mocks = vi.hoisted(() => ({ isAdmin: true }));

vi.mock('../store/auth.store', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../store/auth.store')>()),
  useAuth: () => ({ isAdmin: mocks.isAdmin }),
}));

vi.mock('../layouts/DashboardLayout', () => ({
  DashboardLayout: ({ children, title }: { children: ReactNode; title?: string }) => (
    <div data-testid="dashboard-layout" data-title={title}>{children}</div>
  ),
}));

import { NumerosPage } from './NumerosPage';

const completo = {
  mes: '2026-11',
  enCurso: false,
  reparaciones: 12,
  total: 900000,
  costoRepuestos: 310000,
  ganancia: 590000,
  sinCosto: [],
  anterior: { mes: '2026-10', reparaciones: 10, total: 800000, ganancia: 500000, sinCosto: 0 },
  comparacion: {
    inflacion: 1.5,
    total: { anteriorAjustado: 812000, variacionReal: 10.8 },
    ganancia: { anteriorAjustado: 507500, variacionReal: 16.3 },
  },
  sinComparacion: null,
};

/** Responde con `cuerpo(mes)` y guarda los meses pedidos. */
const serve = (cuerpo: (mes: string) => Record<string, unknown> = (mes) => ({ ...completo, mes })) => {
  const pedidos: Array<string | null> = [];
  server.use(http.get(`${API}/ganancias`, ({ request }) => {
    const mes = new URL(request.url).searchParams.get('mes');
    pedidos.push(mes);
    return HttpResponse.json(cuerpo(mes ?? '2026-12'));
  }));
  return pedidos;
};

const delRango = {
  ...completo,
  mes: null,
  desde: '2026-11-03',
  hasta: '2026-11-20',
  enCurso: false,
  anterior: null,
  comparacion: null,
  sinComparacion: 'RANGO',
};

/** Responde a los pedidos por rango y guarda la query string de cada uno. */
const serveRango = (cuerpo: Record<string, unknown> | (() => Response) = delRango) => {
  const pedidos: string[] = [];
  server.use(http.get(`${API}/ganancias`, ({ request }) => {
    const url = new URL(request.url);
    pedidos.push(url.search);
    if (typeof cuerpo === 'function') return cuerpo();
    return HttpResponse.json(cuerpo);
  }));
  return pedidos;
};

const renderUI = (url = '/numeros/ganancias?mes=2026-11') => renderWithProviders(<NumerosPage />, { initialEntries: [url], routePath: '/numeros/:tab' });

describe('NumerosPage Ganancias', () => {
  beforeEach(() => {
    mocks.isAdmin = true;
    // Solo el reloj: MSW y TanStack Query siguen con timers reales.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-19T15:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('muestra el resumen del mes y aclara que no es plata cobrada', async () => {
    serve();
    renderUI();

    expect(screen.getByTestId('dashboard-layout')).toHaveAttribute('data-title', 'Números');
    expect(await screen.findByRole('heading', { name: 'Noviembre 2026' })).toBeVisible();
    const resumen = await screen.findByRole('region', { name: 'Resumen del mes' });
    expect(within(resumen).getByText('Trabajos entregados').parentElement).toHaveTextContent('12');
    expect(within(resumen).getByText('Costo de repuestos').parentElement).toHaveTextContent(plata(310000));
    // Total trabajado y Ganancia son la cifra de la pestaña elegida: no se repiten en el cuerpo.
    expect(within(resumen).queryByText('Total trabajado')).not.toBeInTheDocument();
    expect(within(resumen).queryByText('Ganancia')).not.toBeInTheDocument();
    const tarjeta = screen.getByRole('tab', { name: 'Ganancias' });
    await waitFor(() => expect(tarjeta).toHaveAccessibleDescription(/Total trabajado.*900\.000/));
    expect(tarjeta).toHaveAccessibleDescription(/Ganancia.*590\.000/);
  });

  it('explica lo que cuenta detrás de "¿Qué incluye?" y no en una columna aparte', async () => {
    serve();
    const user = userEvent.setup();
    renderUI();
    await screen.findByRole('region', { name: 'Resumen del mes' });
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '¿Qué incluye Ganancias?' }));
    const nota = screen.getByRole('note', { name: 'Qué cuenta Ganancias' });
    expect(nota).toHaveTextContent(/trabajos entregados, no el dinero cobrado/i);
    expect(nota).toHaveTextContent(/Cobros/);
    expect(nota).toHaveTextContent(/alquiler y sueldos/i);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
  });

  it('pide el mes de la URL y, sin mes, el actual argentino', async () => {
    const pedidos = serve();
    renderUI('/numeros/ganancias');
    await screen.findByRole('heading', { name: 'Diciembre 2026' });
    expect(pedidos).toEqual(['2026-12']);
  });

  it.each(['2027-03', 'basura', '2019-01'])('un mes inválido o futuro (%s) vuelve al actual', async (mes) => {
    const pedidos = serve();
    renderUI(`/numeros/ganancias?mes=${mes}`);
    await screen.findByRole('heading', { name: 'Diciembre 2026' });
    expect(pedidos).toEqual(['2026-12']);
  });

  it('dos toques seguidos retroceden dos meses, aunque el primero no haya terminado de pintarse', async () => {
    serve();
    renderUI('/numeros/ganancias');
    await screen.findByRole('heading', { name: 'Diciembre 2026' });
    const anterior = screen.getByRole('button', { name: /Mes anterior/ });
    // Un solo act con clics nativos: entre uno y otro React no vacía las transiciones pendientes.
    await act(async () => { anterior.click(); anterior.click(); });
    expect(await screen.findByRole('heading', { name: 'Octubre 2026' })).toBeVisible();
  });

  it('muestra pérdida en valor absoluto y con la etiqueta Pérdida', async () => {
    serve((mes) => ({ ...completo, mes, ganancia: -45000, comparacion: null, sinComparacion: 'INFLACION_PENDIENTE' }));
    renderUI();
    await screen.findByRole('region', { name: 'Resumen del mes' });
    const tarjeta = screen.getByRole('tab', { name: 'Ganancias' });
    await waitFor(() => expect(tarjeta).toHaveAccessibleDescription(/Pérdida/));
    const perdida = within(tarjeta).getByText('Pérdida').parentElement!;
    expect(perdida).toHaveTextContent(`Pérdida${plata(45000)}`);
    expect(perdida).not.toHaveTextContent('-');
    expect(perdida.innerHTML).toMatch(/danger/);
  });

  it('con reparaciones sin costo aclara cuántas faltan y las lista con enlace', async () => {
    serve((mes) => ({
      ...completo,
      mes,
      sinCosto: [
        { id: 7, codigo: 'ORD-2026-0007', equipo: 'Samsung A32', repuestosSinCosto: 2 },
        { id: 9, codigo: 'ORD-2026-0009', equipo: 'iPhone 11', repuestosSinCosto: 1 },
        { id: 11, codigo: 'ORD-2026-0011', equipo: 'Moto G', repuestosSinCosto: 1 },
      ],
    }));
    renderUI();
    expect(await screen.findByText('Falta el costo en 3 de 12 reparaciones: no están en esta ganancia.')).toBeVisible();
    // La cuenta no cierra contra el total de las 12: la etiqueta dice cuántas entran.
    expect(screen.getByText('Costo de repuestos de 9 reparaciones')).toBeVisible();
    const lista = screen.getByRole('list', { name: 'Reparaciones sin costo' });
    const primera = within(lista).getByRole('link', { name: /ORD-2026-0007/ });
    expect(primera).toHaveAttribute('href', '/reparaciones/7');
    expect(primera).toHaveTextContent('Samsung A32');
    expect(primera).toHaveTextContent('2 repuestos sin costo');
    expect(within(lista).getByRole('link', { name: /ORD-2026-0009/ })).toHaveTextContent('1 repuesto sin costo');
  });

  it('sin ninguna reparación completa no muestra un número y pide cargar los costos', async () => {
    serve((mes) => ({
      ...completo,
      mes,
      costoRepuestos: 0,
      ganancia: null,
      sinCosto: [{ id: 7, codigo: 'ORD-2026-0007', equipo: 'Samsung A32', repuestosSinCosto: 2 }],
      comparacion: { ...completo.comparacion, ganancia: null },
    }));
    renderUI();
    const resumen = await screen.findByRole('region', { name: 'Resumen del mes' });
    expect(within(resumen).getByText(/Cargá los costos de los repuestos para ver la ganancia/)).toBeVisible();
    expect(within(resumen).queryByText('Costo de repuestos')).not.toBeInTheDocument();
    expect(within(resumen).getByText('Ganancia').parentElement).not.toHaveTextContent('$');
    const tarjeta = screen.getByRole('tab', { name: 'Ganancias' });
    await waitFor(() => expect(tarjeta).toHaveAccessibleDescription(/Ganancia.*—/));
  });

  describe('comparación con la inflación', () => {
    it('cuenta el cambio real con palabras, la plata ajustada y la fuente', async () => {
      serve();
      renderUI();
      const comparacion = await screen.findByRole('region', { name: 'Contra la inflación' });
      expect(comparacion).toHaveTextContent('Comparamos noviembre con octubre, después de sumarle a octubre la inflación de noviembre.');
      expect(comparacion).toHaveTextContent(`Octubre, a precios de noviembre: ${plata(812000)}`);
      expect(comparacion).toHaveTextContent('Le ganaste a la inflación: 10,8 % más que octubre');
      expect(comparacion).toHaveTextContent(`Ganancia de octubre, a precios de noviembre: ${plata(507500)}`);
      expect(comparacion).toHaveTextContent('Le ganaste a la inflación: 16,3 % más que octubre');
      expect(comparacion).toHaveTextContent('Inflación de noviembre: 1,5 %. Fuente: Banco Central.');
    });

    it('los montos ajustados son una estimación: van en pesos enteros', async () => {
      serve((mes) => ({
        ...completo,
        mes,
        comparacion: {
          inflacion: 1.5,
          total: { anteriorAjustado: 812345.67, variacionReal: 10.8 },
          ganancia: { anteriorAjustado: 507500.49, variacionReal: 16.3 },
        },
      }));
      renderUI();
      const comparacion = await screen.findByRole('region', { name: 'Contra la inflación' });
      expect(comparacion).toHaveTextContent(`Octubre, a precios de noviembre: ${plata(812346)}`);
      expect(comparacion).toHaveTextContent(`Ganancia de octubre, a precios de noviembre: ${plata(507500)}`);
      expect(comparacion).not.toHaveTextContent(',67');
    });

    it('lo que baja se dice con palabras y no solo con color', async () => {
      serve((mes) => ({
        ...completo,
        mes,
        comparacion: {
          inflacion: 1.5,
          total: { anteriorAjustado: 812000, variacionReal: -4 },
          ganancia: { anteriorAjustado: 507500, variacionReal: 0 },
        },
      }));
      renderUI();
      const comparacion = await screen.findByRole('region', { name: 'Contra la inflación' });
      expect(comparacion).toHaveTextContent('Quedaste por debajo de la inflación: 4 % menos que octubre');
      expect(comparacion).toHaveTextContent('Igualaste a la inflación');
      expect(within(comparacion).getAllByText(/^(↑|↓|=)$/, { selector: '[aria-hidden="true"]' }).length).toBe(2);
    });

    it.each([
      ['MES_EN_CURSO', '2026-12', 'Diciembre todavía no terminó. Lo comparamos con la inflación cuando cierre el mes.'],
      ['SIN_MES_ANTERIOR', '2026-11', 'No entregaste reparaciones en octubre, así que no hay con qué comparar.'],
      ['INFLACION_PENDIENTE', '2026-11', 'Todavía no se publicó la inflación de noviembre. Suele salir a mediados de diciembre.'],
    ])('explica %s', async (razon, mes, texto) => {
      serve((m) => ({ ...completo, mes: m, comparacion: null, sinComparacion: razon, anterior: null }));
      renderUI(`/numeros/ganancias?mes=${mes}`);
      const comparacion = await screen.findByRole('region', { name: 'Contra la inflación' });
      expect(comparacion).toHaveTextContent(texto);
      expect(comparacion).not.toHaveTextContent('Fuente');
    });

    it('si falta el costo de este mes para comparar la ganancia, lo dice', async () => {
      serve((mes) => ({
        ...completo,
        mes,
        sinCosto: [{ id: 7, codigo: 'ORD-2026-0007', equipo: 'Samsung A32', repuestosSinCosto: 2 }],
        comparacion: { ...completo.comparacion, ganancia: null },
      }));
      renderUI();
      const comparacion = await screen.findByRole('region', { name: 'Contra la inflación' });
      expect(comparacion).toHaveTextContent('Para comparar la ganancia, cargá los costos que faltan en noviembre.');
      expect(comparacion).toHaveTextContent('Le ganaste a la inflación: 10,8 % más que octubre');
    });

    it('si falta en el mes anterior, lo dice y ofrece ir a ese mes', async () => {
      const pedidos = serve((mes) => (mes === '2026-10'
        ? { ...completo, mes, comparacion: null, sinComparacion: 'INFLACION_PENDIENTE' }
        : {
          ...completo,
          mes,
          anterior: { ...completo.anterior, ganancia: null, sinCosto: 3 },
          comparacion: { ...completo.comparacion, ganancia: null },
        }));
      const user = userEvent.setup();
      renderUI();
      const comparacion = await screen.findByRole('region', { name: 'Contra la inflación' });
      expect(comparacion).toHaveTextContent('Para comparar la ganancia, faltan costos en octubre (3 reparaciones).');
      await user.click(within(comparacion).getByRole('button', { name: 'Ir a octubre y cargar los costos' }));
      expect(await screen.findByRole('heading', { name: 'Octubre 2026' })).toBeVisible();
      expect(pedidos).toEqual(['2026-11', '2026-10']);
    });

    it('si el total no se puede comparar, no inventa un porcentaje', async () => {
      serve((mes) => ({
        ...completo,
        mes,
        comparacion: { inflacion: 1.5, total: { anteriorAjustado: 0, variacionReal: null }, ganancia: null },
        anterior: { ...completo.anterior, ganancia: 500000, sinCosto: 0 },
        sinCosto: [],
      }));
      renderUI();
      const comparacion = await screen.findByRole('region', { name: 'Contra la inflación' });
      expect(comparacion).not.toHaveTextContent('Le ganaste');
      expect(comparacion).toHaveTextContent('No hay con qué comparar el total de octubre.');
    });
  });

  describe('inflación estimada', () => {
    const pendiente = {
      ...completo,
      mes: '2026-11',
      comparacion: null,
      sinComparacion: 'INFLACION_PENDIENTE',
      estimacionDisponible: { mes: '2026-10', inflacion: 2.3 },
    };
    const estimada = {
      ...completo,
      mes: '2026-11',
      comparacion: { ...completo.comparacion, inflacion: 2.3, estimada: true, inflacionDe: '2026-10' },
      sinComparacion: null,
      estimacionDisponible: null,
    };
    /** Responde según `inflacionEstimada` y guarda las query strings. */
    const serveEstimacion = () => {
      const pedidos: string[] = [];
      server.use(http.get(`${API}/ganancias`, ({ request }) => {
        const url = new URL(request.url);
        pedidos.push(url.search);
        return HttpResponse.json(url.searchParams.get('inflacionEstimada') === 'true' ? estimada : pendiente);
      }));
      return pedidos;
    };

    it('no pide la estimación si no la elegiste, y pregunta si querés usarla', async () => {
      const pedidos = serveEstimacion();
      renderUI('/numeros/ganancias?mes=2026-11');
      const tarjeta = await screen.findByRole('region', { name: 'Contra la inflación' });
      expect(pedidos).toEqual(['?mes=2026-11']);
      expect(tarjeta).toHaveTextContent('La inflación de noviembre todavía no se publicó. ¿Querés estimarla con la de octubre (2,3 %)?');
      expect(within(tarjeta).getByRole('button', { name: 'Usar la de octubre' })).toBeVisible();
    });

    it('al aceptar pide inflacionEstimada=true, muestra la comparación con su etiqueta y lo recuerda', async () => {
      const pedidos = serveEstimacion();
      const user = userEvent.setup();
      renderUI('/numeros/ganancias?mes=2026-11');
      await user.click(await screen.findByRole('button', { name: 'Usar la de octubre' }));
      const tarjeta = await screen.findByText(/Estimado con la inflación de octubre \(2,3 %\)/);
      expect(pedidos.at(-1)).toContain('inflacionEstimada=true');
      expect(tarjeta).toHaveTextContent('Se reemplaza cuando se publique la de noviembre.');
      const region = screen.getByRole('region', { name: 'Contra la inflación' });
      expect(region).toHaveTextContent('Le ganaste a la inflación');
      expect(region).not.toHaveTextContent('Fuente: Banco Central');
      expect(localStorage.getItem('ordenfix-ganancias-inflacion-estimada')).toBe('true');
    });

    it('con la preferencia guardada pide la estimación desde el primer pedido', async () => {
      localStorage.setItem('ordenfix-ganancias-inflacion-estimada', 'true');
      const pedidos = serveEstimacion();
      renderUI('/numeros/ganancias?mes=2026-11');
      await screen.findByText(/Estimado con la inflación de octubre/);
      expect(pedidos).toEqual(['?mes=2026-11&inflacionEstimada=true']);
    });

    it('"No estimar" apaga la preferencia y vuelve a preguntar', async () => {
      localStorage.setItem('ordenfix-ganancias-inflacion-estimada', 'true');
      const pedidos = serveEstimacion();
      const user = userEvent.setup();
      renderUI('/numeros/ganancias?mes=2026-11');
      await user.click(await screen.findByRole('button', { name: 'No estimar' }));
      expect(await screen.findByRole('button', { name: 'Usar la de octubre' })).toBeVisible();
      expect(pedidos.at(-1)).toBe('?mes=2026-11');
      expect(localStorage.getItem('ordenfix-ganancias-inflacion-estimada')).toBeNull();
    });

    it('no pide la estimación en un rango de días', async () => {
      localStorage.setItem('ordenfix-ganancias-inflacion-estimada', 'true');
      const pedidos = serveRango();
      renderUI('/numeros/ganancias?desde=2026-11-03&hasta=2026-11-20');
      await screen.findByRole('region', { name: 'Contra la inflación' });
      expect(pedidos[0]).not.toContain('inflacionEstimada');
    });
  });

  describe('selector de mes', () => {
    it('va al mes anterior y al siguiente, y lo deja en la URL', async () => {
      const pedidos = serve();
      const user = userEvent.setup();
      const { router } = renderUI('/numeros/ganancias?mes=2026-11');
      await screen.findByRole('heading', { name: 'Noviembre 2026' });

      await user.click(screen.getByRole('button', { name: /Mes anterior/ }));
      expect(await screen.findByRole('heading', { name: 'Octubre 2026' })).toBeVisible();
      expect(router.state.location.search).toBe('?mes=2026-10');

      await user.click(screen.getByRole('button', { name: /Mes siguiente/ }));
      expect(await screen.findByRole('heading', { name: 'Noviembre 2026' })).toBeVisible();
      expect(router.state.location.search).toBe('?mes=2026-11');
      expect(pedidos).toContain('2026-10');
    });

    it('en el mes actual no hay siguiente y el motivo está asociado al botón, sin texto largo al lado', async () => {
      serve();
      renderUI('/numeros/ganancias');
      await screen.findByRole('heading', { name: 'Diciembre 2026' });
      const siguiente = screen.getByRole('button', { name: /Mes siguiente/ });
      expect(siguiente).toBeDisabled();
      expect(siguiente).toHaveAccessibleDescription('Diciembre es el mes en curso: todavía no hay un mes siguiente.');
      expect(screen.queryByText('Diciembre es el mes en curso: todavía no hay un mes siguiente.', { selector: 'p' })).not.toBeInTheDocument();
    });

    it('muestra el motivo en un tooltip al apoyar el mouse sobre la flecha apagada', async () => {
      serve();
      const user = userEvent.setup();
      renderUI('/numeros/ganancias');
      await screen.findByRole('heading', { name: 'Diciembre 2026' });
      await user.hover(screen.getByRole('button', { name: /Mes siguiente/ }).parentElement as HTMLElement);
      expect(await screen.findByRole('tooltip')).toHaveTextContent('Diciembre es el mes en curso: todavía no hay un mes siguiente.');
    });

    it('ordena la cabecera: anterior, período, siguiente y selector de rango en una misma fila', async () => {
      serve();
      renderUI('/numeros/ganancias');
      await screen.findByRole('heading', { name: 'Diciembre 2026' });
      const fila = screen.getByRole('group', { name: 'Elegir mes' }).parentElement as HTMLElement;
      const orden = within(fila).getAllByRole('button').map((b) => b.getAttribute('aria-label') ?? b.textContent);
      expect(orden[0]).toMatch(/^Mes anterior/);
      expect(orden[1]).toMatch(/^Mes siguiente/);
      expect(orden[2]).toMatch(/Período/);
      expect(within(fila).getByRole('heading', { name: 'Diciembre 2026' })).toBeVisible();
    });

    it('el mes actual queda sin parámetro en la URL', async () => {
      serve();
      const user = userEvent.setup();
      const { router } = renderUI('/numeros/ganancias?mes=2026-11');
      await screen.findByRole('heading', { name: 'Noviembre 2026' });
      await user.click(screen.getByRole('button', { name: /Mes siguiente/ }));
      await screen.findByRole('heading', { name: 'Diciembre 2026' });
      expect(router.state.location.search).toBe('');
    });

    it('el primer mes con datos no tiene anterior y dice por qué', async () => {
      serve();
      renderUI('/numeros/ganancias?mes=2020-01');
      await screen.findByRole('heading', { name: 'Enero 2020' });
      const anterior = screen.getByRole('button', { name: /Mes anterior/ });
      expect(anterior).toBeDisabled();
      expect(anterior).toHaveAccessibleDescription('Los datos empiezan en enero de 2020.');
    });
  });

  describe('estados', () => {
    it('muestra un esqueleto mientras carga', async () => {
      server.use(http.get(`${API}/ganancias`, async () => {
        await new Promise((resolve) => setTimeout(resolve, 50));
        return HttpResponse.json(completo);
      }));
      renderUI();
      expect(screen.getByRole('status', { name: 'Cargando ganancias' })).toBeVisible();
      await screen.findByRole('region', { name: 'Resumen del mes' });
    });

    it('ante un error ofrece reintentar', async () => {
      let intentos = 0;
      server.use(http.get(`${API}/ganancias`, () => {
        intentos += 1;
        return intentos === 1 ? HttpResponse.json({ message: 'boom' }, { status: 500 }) : HttpResponse.json(completo);
      }));
      const user = userEvent.setup();
      renderUI();
      expect(await screen.findByText('No pudimos cargar las ganancias.')).toBeVisible();
      await user.click(screen.getByRole('button', { name: 'Reintentar' }));
      expect(await screen.findByRole('region', { name: 'Resumen del mes' })).toBeVisible();
    });

    it('las ventas de mostrador van en su propio bloque, también si no hubo entregas', async () => {
      serve((mes) => ({
        mes, enCurso: false, reparaciones: 0, total: 0, costoRepuestos: 0, ganancia: null, sinCosto: [],
        anterior: null, comparacion: null, sinComparacion: 'SIN_MES_ANTERIOR',
        ventas: { cantidad: 3, total: 40000, costo: 12000, ganancia: 18000, sinCosto: 1 },
      }));
      renderUI();
      const ventas = within(await screen.findByRole('region', { name: 'Ventas de mostrador' }));
      expect(ventas.getByText('Total vendido').nextSibling).toHaveTextContent(plata(40000));
      expect(ventas.getByText('Ganancia de 2 ventas').nextSibling).toHaveTextContent(plata(18000));
      expect(ventas.getByText(/Una venta tiene algo sin costo/)).toBeVisible();
      expect(screen.getByText('No entregaste reparaciones en noviembre.')).toBeVisible();
    });

    it('sin ventas en el período no agrega un bloque vacío', async () => {
      serve((mes) => ({ ...completo, mes, ventas: { cantidad: 0, total: 0, costo: 0, ganancia: null, sinCosto: 0 } }));
      renderUI();
      expect(await screen.findByRole('region', { name: 'Resumen del mes' })).toBeVisible();
      expect(screen.queryByRole('region', { name: 'Ventas de mostrador' })).not.toBeInTheDocument();
    });

    it('un mes sin entregas lo dice con el nombre del mes', async () => {
      serve((mes) => ({
        mes, enCurso: false, reparaciones: 0, total: 0, costoRepuestos: 0, ganancia: null, sinCosto: [],
        anterior: null, comparacion: null, sinComparacion: 'SIN_MES_ANTERIOR',
      }));
      renderUI();
      expect(await screen.findByText('No entregaste reparaciones en noviembre.')).toBeVisible();
      expect(screen.queryByRole('region', { name: 'Resumen del mes' })).not.toBeInTheDocument();
    });

    it('un empleado que abre la ruta de Ganancias vuelve a Cobros y no se manda ninguna request', async () => {
      mocks.isAdmin = false;
      const pedidos = serve();
      const { router } = renderUI('/numeros/ganancias?mes=2026-11');
      await waitFor(() => expect(router.state.location.pathname).toBe('/numeros/cobros'));
      expect(router.state.location.search).toBe('?mes=2026-11');
      expect(screen.queryByRole('tab', { name: 'Ganancias' })).not.toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: 'Ganancias' })).not.toBeInTheDocument();
      await new Promise((resolve) => setTimeout(resolve, 30));
      await waitFor(() => expect(pedidos).toEqual([]));
    });
  });

  describe('rango de días', () => {
    it('pide por desde y hasta, muestra el rango como título y explica por qué no compara', async () => {
      const pedidos = serveRango();
      renderUI('/numeros/ganancias?desde=2026-11-03&hasta=2026-11-20');

      expect(await screen.findByRole('heading', { name: '3 nov – 20 nov 2026' })).toBeVisible();
      const resumen = await screen.findByRole('region', { name: 'Resumen del período' });
      expect(within(resumen).getByText('Trabajos entregados').parentElement).toHaveTextContent('12');
      const comparacion = screen.getByRole('region', { name: 'Contra la inflación' });
      expect(comparacion).toHaveTextContent('La comparación con el mes anterior y la inflación se ve eligiendo un mes entero.');
      expect(comparacion).not.toHaveTextContent('Fuente');
      expect(pedidos).toEqual(['?desde=2026-11-03&hasta=2026-11-20']);
      expect(screen.getByRole('button', { name: 'Volver al mes' })).toBeVisible();
    });

    it('en modo mes no ofrece volver al mes y el selector de fechas invita a elegir', async () => {
      serve();
      renderUI('/numeros/ganancias?mes=2026-11');
      await screen.findByRole('heading', { name: 'Noviembre 2026' });
      expect(screen.queryByRole('button', { name: 'Volver al mes' })).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Período: Elegí las fechas' })).toBeVisible();
    });

    it('elegir un rango en el calendario lo pide y lo deja en la URL en lugar del mes', async () => {
      serve();
      const user = userEvent.setup();
      const { router } = renderUI('/numeros/ganancias?mes=2026-10');
      await screen.findByRole('heading', { name: 'Octubre 2026' });
      const pedidos = serveRango();

      await user.click(screen.getByRole('button', { name: 'Período: Elegí las fechas' }));
      await user.click(screen.getByRole('button', { name: /^martes, 3 de noviembre de 2026/ }));
      expect(screen.getByText('Elegí el día final')).toBeVisible();
      await user.click(screen.getByRole('button', { name: /^viernes, 20 de noviembre de 2026/ }));
      await user.click(screen.getByRole('button', { name: 'Aplicar' }));

      expect(await screen.findByRole('heading', { name: '3 nov – 20 nov 2026' })).toBeVisible();
      expect(router.state.location.search).toBe('?desde=2026-11-03&hasta=2026-11-20');
      expect(pedidos).toEqual(['?desde=2026-11-03&hasta=2026-11-20']);
    });

    it('Limpiar en el calendario vuelve al mes donde termina el rango', async () => {
      serveRango();
      const user = userEvent.setup();
      const { router } = renderUI('/numeros/ganancias?desde=2026-11-03&hasta=2026-11-20');
      await screen.findByRole('heading', { name: '3 nov – 20 nov 2026' });
      serve();
      await user.click(screen.getByRole('button', { name: /Período: 3 nov – 20 nov 2026/ }));
      await user.click(screen.getByRole('button', { name: 'Limpiar' }));
      expect(await screen.findByRole('heading', { name: 'Noviembre 2026' })).toBeVisible();
      expect(router.state.location.search).toBe('?mes=2026-11');
    });

    it('las flechas vuelven al modo mes, relativas al mes donde termina el rango', async () => {
      serveRango({ ...delRango, desde: '2026-09-10', hasta: '2026-10-05' });
      const user = userEvent.setup();
      const { router } = renderUI('/numeros/ganancias?desde=2026-09-10&hasta=2026-10-05');
      await screen.findByRole('heading', { name: '10 sep – 5 oct 2026' });
      expect(screen.getByRole('button', { name: 'Mes anterior: septiembre' })).toBeVisible();
      expect(screen.getByRole('button', { name: 'Mes siguiente: noviembre' })).toBeVisible();

      serve();
      await user.click(screen.getByRole('button', { name: 'Mes siguiente: noviembre' }));
      expect(await screen.findByRole('heading', { name: 'Noviembre 2026' })).toBeVisible();
      expect(router.state.location.search).toBe('?mes=2026-11');
    });

    it('si el rango termina en el mes en curso no hay mes siguiente', async () => {
      serveRango({ ...delRango, desde: '2026-12-01', hasta: '2026-12-19' });
      renderUI('/numeros/ganancias?desde=2026-12-01&hasta=2026-12-19');
      await screen.findByRole('heading', { name: '1 dic – 19 dic 2026' });
      expect(screen.getByRole('button', { name: /Mes siguiente/ })).toBeDisabled();
    });

    it('Volver al mes vuelve al mes donde termina el rango y lo deja en la URL', async () => {
      serveRango();
      const user = userEvent.setup();
      const { router } = renderUI('/numeros/ganancias?desde=2026-11-03&hasta=2026-11-20');
      await screen.findByRole('heading', { name: '3 nov – 20 nov 2026' });
      serve();
      await user.click(screen.getByRole('button', { name: 'Volver al mes' }));
      expect(await screen.findByRole('heading', { name: 'Noviembre 2026' })).toBeVisible();
      expect(router.state.location.search).toBe('?mes=2026-11');
      expect(screen.queryByRole('button', { name: 'Volver al mes' })).not.toBeInTheDocument();
    });

    it('un rango a medias o ilegible en la URL se descarta y se muestra el mes', async () => {
      const pedidos = serve();
      renderUI('/numeros/ganancias?desde=2026-11-03&hasta=basura');
      await screen.findByRole('heading', { name: 'Diciembre 2026' });
      expect(pedidos).toEqual(['2026-12']);
    });

    it('sin reparaciones en el rango lo dice sin inventar un mes', async () => {
      serveRango({ ...delRango, reparaciones: 0, total: 0, costoRepuestos: 0, ganancia: null });
      renderUI('/numeros/ganancias?desde=2026-11-03&hasta=2026-11-20');
      expect(await screen.findByText('No entregaste reparaciones en este período.')).toBeVisible();
    });

    it.each([
      ['RANGO_INVALIDO', 'Las fechas no son válidas. Elegí un día de inicio que no sea posterior al día final.'],
      ['RANGO_MUY_LARGO', 'El período puede tener hasta 366 días (un año). Elegí uno más corto.'],
      ['RANGO_FUTURO', 'El período no puede incluir días que todavía no llegaron. Elegí fechas hasta hoy.'],
    ])('un 400 %s se explica en español y sin reintentar', async (code, texto) => {
      serveRango(() => HttpResponse.json({ code, message: 'x' }, { status: 400 }) as unknown as Response);
      renderUI('/numeros/ganancias?desde=2025-01-01&hasta=2026-11-20');
      expect(await screen.findByText(texto)).toBeVisible();
      expect(screen.queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument();
      // El selector sigue ahí para corregir el período.
      expect(screen.getByRole('button', { name: /Período:/ })).toBeVisible();
    });
  });
});
