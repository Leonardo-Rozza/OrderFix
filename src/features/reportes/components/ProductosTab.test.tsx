import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { entrarComo } from '../../../test/entrarComo';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { API, server } from '../../../test/server';
import type { ProductoReporte, ReporteProductos, ReposicionProductos } from '../types';

const mocks = vi.hoisted(() => ({ telefono: '11 5555-0000' as string | null, inventario: true }));
vi.mock('../../../api/queries/suscripcion.queries', () => ({ useFunciones: () => ({ inventario: mocks.inventario, ventas: true }) }));
vi.mock('../../../api/queries/perfil.queries', () => ({ usePerfilQuery: () => ({ data: { taller: { telefono: mocks.telefono } }, isPending: false }) }));

import { ProductosTab } from './ProductosTab';

const producto = (articuloId: number | null, nombre: string, unidades: number, datos: Partial<ProductoReporte> = {}): ProductoReporte => ({
  articuloId, nombre, categoria: 'Fundas', stock: 5, unidades, vendido: unidades * 1000, ganancia: unidades * 400, unidadesSinCosto: 0, enReparaciones: 0, ...datos,
});
const totales = { ventas: 4, unidades: 10, vendido: 10000, ganancia: 4000, unidadesSinCosto: 0 };
const base: ReporteProductos = {
  desde: '2026-12-01', hasta: '2026-12-24', totales,
  anterior: { desde: '2026-11-01', hasta: '2026-11-24', totales: { ...totales, vendido: 8000, unidades: 20, ventas: 4 } },
  usoEnReparacionesDesde: '2026-12-16',
  dias: [{ fecha: '2026-12-18', unidades: 7, vendido: 7000 }, { fecha: '2026-12-21', unidades: 3, vendido: 3000 }],
  productos: [
    producto(1, 'Funda A', 7), producto(2, 'Cable C', 2, { categoria: null, ganancia: null, unidadesSinCosto: 2, enReparaciones: 1 }),
    producto(null, 'Pin', 1, { categoria: null, stock: null }), producto(3, 'Módulo', 0, { categoria: 'Pantallas', enReparaciones: 6, stock: 0, ganancia: null }),
  ],
};
const compras: ReposicionProductos = {
  dias: 60, demora: 7, cobertura: 30,
  comprar: [
    { articuloId: 3, nombre: 'Módulo', categoria: 'Pantallas', stock: 0, stockMinimo: 0, motivo: 'RITMO', unidades: 6, porMes: 6.5, seAcaba: '2026-12-24', comprarEl: '2026-12-24', cantidad: 8, costo: 80000 },
    { articuloId: 1, nombre: 'Funda A', categoria: 'Fundas', stock: 5, stockMinimo: 1, motivo: 'RITMO', unidades: 7, porMes: 7, seAcaba: '2027-01-14', comprarEl: '2027-01-03', cantidad: 7, costo: null },
    { articuloId: 9, nombre: 'Vidrio', categoria: null, stock: 2, stockMinimo: 2, motivo: 'MINIMO', unidades: 0, porMes: null, seAcaba: null, comprarEl: '2026-12-24', cantidad: null, costo: null },
  ],
  masAdelante: 1, faltanDatos: 2, costoTotal: 80000, sinCosto: 2, quietosDesde: null,
  quietos: [{ articuloId: 7, nombre: 'Auricular', categoria: null, stock: 3, costo: 9000 }], quietosCantidad: 1, quietosCosto: 9000,
};

let pedidos: string[] = [];
let pedidosCompras: string[] = [];
const servir = (reporte: Partial<ReporteProductos> = {}, reposicion: Partial<ReposicionProductos> = {}) => server.use(
  http.get(`${API}/reportes/productos`, ({ request }) => { pedidos.push(new URL(request.url).search); return HttpResponse.json({ ...base, ...reporte }); }),
  http.get(`${API}/reportes/reposicion`, ({ request }) => { pedidosCompras.push(new URL(request.url).search); return HttpResponse.json({ ...compras, ...reposicion }); }),
  http.get(`${API}/inventario/categorias`, () => HttpResponse.json([{ nombre: 'Fundas', articulos: 4 }, { nombre: 'Pantallas', articulos: 1 }])),
  http.get(`${API}/inventario/:id`, ({ params }) => HttpResponse.json({ id: Number(params.id), nombre: 'Funda A' })),
);
const abrir = (url = '/') => {
  const vista = renderWithProviders(<ProductosTab periodo={{ mes: '2026-12' }} />, { initialEntries: [url] });
  return { user: userEvent.setup(), ...vista };
};
const texto = (elemento: HTMLElement) => (elemento.textContent ?? '').replace(/\u00a0/g, ' ');

beforeEach(() => {
  entrarComo('ROLE_ADMIN');
  Object.assign(mocks, { telefono: '11 5555-0000', inventario: true });
  window.localStorage.removeItem('ordenfix-reporte-demora');
  pedidos = [];
  pedidosCompras = [];
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-24T15:00:00Z'));
  servir();
});
afterEach(() => vi.useRealTimers());

describe('ProductosTab', () => {
  it('muestra las cifras del período comparadas con el anterior', async () => {
    abrir();
    const resumen = await screen.findByRole('region', { name: 'Resumen de ventas' });
    expect(texto(resumen)).toContain('Vendido$ 10.000+25 %');
    expect(texto(resumen)).toContain('Unidades10-50 %');
    expect(texto(resumen)).toContain('Ventas4Igual');
    expect(texto(resumen)).toContain('Promedio por venta$ 2.500');
    expect(texto(resumen)).toContain('del 1 al 24 de noviembre de 2026');
    expect(pedidos).toEqual(['?desde=2026-12-01&hasta=2026-12-24']);
  });

  it('el gráfico arranca en el mejor día y con las flechas se leen los demás', async () => {
    const { user } = abrir();
    const grafico = await screen.findByRole('region', { name: 'Ventas por día' });
    expect(texto(grafico)).toContain('Mejor día: Viernes 18 de diciembre$ 7.0007 unidades');
    const columnas = within(grafico).getAllByRole('button');
    expect(columnas).toHaveLength(24);
    // Una sola parada de Tab para todo el gráfico.
    expect(columnas.filter((c) => c.tabIndex === 0)).toHaveLength(1);
    columnas[17].focus();
    await user.keyboard('{ArrowRight}');
    expect(columnas[18]).toHaveFocus();
    expect(texto(grafico)).toContain('Sábado 19 de diciembre$ 00 unidades');
  });

  it('medir en unidades cambia los gráficos', async () => {
    const { user } = abrir();
    const semana = await screen.findByRole('region', { name: 'Qué día se vende más' });
    expect(texto(semana)).toContain('Viernes$ 2.333');
    await user.click(screen.getByRole('button', { name: 'Unidades' }));
    expect(texto(semana)).toContain('Viernes2,3');
  });

  it('el ranking va de los que más a los que menos, y lo usado en reparaciones se ordena aparte', async () => {
    const { user } = abrir();
    const ranking = await screen.findByRole('region', { name: 'Lo más y lo menos vendido' });
    const nombres = () => within(ranking).getAllByRole('listitem').map((li) => texto(li).replace(/^\d+/, ''));
    expect(nombres()[0]).toMatch(/^Funda A7 unidades/);
    expect(nombres()[1]).toContain('1 en reparaciones');
    expect(nombres()).toHaveLength(3);
    await user.click(within(ranking).getByRole('button', { name: 'Los que menos' }));
    expect(nombres()[0]).toMatch(/^Pin1 unidadArtículo suelto/);
    await user.click(within(ranking).getByRole('button', { name: 'Los que más' }));
    await user.selectOptions(within(ranking).getByRole('combobox', { name: 'Ordenar productos por' }), 'enReparaciones');
    expect(nombres()[0]).toMatch(/^Módulo6 unidades.*sin stock/);
    await user.selectOptions(within(ranking).getByRole('combobox', { name: 'Ordenar productos por' }), 'ganancia');
    expect(within(ranking).getByText('Un producto no aparece porque no tiene costo.')).toBeVisible();
  });

  it('tocar un producto o una categoría filtra todo, queda en la URL y se puede quitar', async () => {
    const { user, router } = abrir('/?mes=2026-12');
    await user.click(await screen.findByRole('button', { name: /Funda A/ }));
    await waitFor(() => expect(pedidos.at(-1)).toBe('?desde=2026-12-01&hasta=2026-12-24&articuloId=1'));
    expect(pedidosCompras.at(-1)).toBe('?demora=7&articuloId=1');
    expect(router.state.location.search).toBe('?mes=2026-12&producto=1');

    await user.selectOptions(screen.getByRole('combobox', { name: 'Filtrar por categoría' }), 'Pantallas');
    await waitFor(() => expect(router.state.location.search).toBe('?mes=2026-12&categoria=Pantallas'));
    await waitFor(() => expect(pedidos.at(-1)).toBe('?desde=2026-12-01&hasta=2026-12-24&categoria=Pantallas'));

    expect(screen.queryByRole('region', { name: 'Por categoría' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Quitar filtro' }));
    expect(router.state.location.search).toBe('?mes=2026-12');
  });

  it('dice qué comprar, por qué, hasta cuándo y cuánto; la demora se recuerda', async () => {
    const { user } = abrir();
    const comprar = await screen.findByRole('region', { name: 'Qué volver a comprar' });
    const filas = within(comprar).getAllByRole('listitem').map(texto);
    expect(filas[0]).toBe('MóduloSin stock, PantallasSalen unos 6,5 por mes y no queda ninguno.Comprá ya8 unidades, $ 80.000');
    expect(filas[1]).toBe('Funda AQuedan 5, FundasSalen unos 7 por mes, se acaba el 14 de enero.Hasta el 3 de enero7 unidades');
    expect(filas[2]).toBe('VidrioQuedan 2Llegó a su mínimo de 2.Comprá yaCantidad: a tu criterio');
    expect(texto(comprar)).toContain('Comprar todo cuesta unos $ 80.000, sin contar 2 artículos');
    expect(texto(comprar)).toContain('De 2 artículos todavía no hay datos');
    await user.selectOptions(within(comprar).getByRole('combobox'), '15');
    await waitFor(() => expect(pedidosCompras.at(-1)).toBe('?demora=15'));
    expect(window.localStorage.getItem('ordenfix-reporte-demora')).toBe('15');
  });

  it('con poca historia dice cuándo van a aparecer las fechas', async () => {
    servir({}, { dias: 8, comprar: [], costoTotal: null, sinCosto: 0 });
    abrir();
    expect(await screen.findByText(/Las primeras van a aparecer en unos 6 días/)).toBeVisible();
  });

  it('sin ventas pero con repuestos usados, muestra lo que más se usó', async () => {
    servir({ totales: { ventas: 0, unidades: 0, vendido: 0, ganancia: null, unidadesSinCosto: 0 }, dias: [], productos: [producto(3, 'Módulo', 0, { enReparaciones: 6 })] });
    abrir();
    expect(texto(await screen.findByRole('region', { name: 'Los más y los menos usados' }))).toContain('Módulo6 unidades');
  });

  it('lo que no se mueve dice cuánto costó, o desde cuándo se va a saber', async () => {
    const { unmount } = abrir();
    expect(texto(await screen.findByRole('region', { name: 'Lo que no se mueve' }))).toContain('1 artículo que te costaron $ 9.000');
    unmount();
    servir({}, { quietosDesde: '2027-01-15', quietos: [], quietosCantidad: 0, quietosCosto: null });
    abrir();
    expect(await screen.findByText(/desde el 15 de enero/)).toBeVisible();
  });

  it('sin ventas lo explica y sigue diciendo qué comprar', async () => {
    servir({ totales: { ventas: 0, unidades: 0, vendido: 0, ganancia: null, unidadesSinCosto: 0 }, dias: [], productos: [] });
    abrir();
    expect(await screen.findByText('No hubo ventas de mostrador en el período')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Ir a Ventas' })).toHaveAttribute('href', '/ventas');
    expect(await screen.findByRole('region', { name: 'Qué volver a comprar' })).toBeVisible();
  });

  it('un período rechazado se explica y un error se puede reintentar', async () => {
    server.use(http.get(`${API}/reportes/productos`, () => HttpResponse.json({ code: 'RANGO_FUTURO' }, { status: 400 })));
    const { unmount } = abrir();
    expect(await screen.findByText('No se puede mostrar ese período')).toBeVisible();
    unmount();
    server.use(http.get(`${API}/reportes/productos`, () => HttpResponse.json({}, { status: 500 })));
    abrir();
    expect(await screen.findByText('No pudimos cargar el reporte de ventas.')).toBeVisible();
  });

  it('organizar categorías se ofrece solo a quien puede modificar el inventario', async () => {
    const { unmount } = abrir();
    expect(await screen.findByText('1 producto de este período no tiene categoría.')).toBeVisible();
    unmount();
    mocks.inventario = false;
    abrir();
    await screen.findByRole('region', { name: 'Por categoría' });
    expect(screen.queryByRole('button', { name: 'Organizar categorías' })).not.toBeInTheDocument();
  });
});

describe('Resumen por WhatsApp', () => {
  const abrirResumen = async () => {
    const { user } = abrir();
    const boton = await screen.findByRole('button', { name: 'Enviar resumen por WhatsApp' });
    await waitFor(() => expect(boton).toBeEnabled());
    await screen.findByRole('region', { name: 'Qué volver a comprar' });
    await user.click(boton);
    return { user, dialogo: screen.getByRole('dialog', { name: 'Enviar resumen por WhatsApp' }) };
  };
  const mensajeDe = (enlace: HTMLElement) => new URL(enlace.getAttribute('href') ?? '').searchParams.get('text') ?? '';

  it('muestra el mensaje y abre WhatsApp al número del taller, sin la ganancia salvo que se pida', async () => {
    const { user, dialogo } = await abrirResumen();
    const enviar = within(dialogo).getByRole('link', { name: 'Enviar al taller' });
    expect(enviar.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/5491155550000\?text=/);
    expect(mensajeDe(enviar)).toBe(texto(within(dialogo).getByRole('region', { name: 'Mensaje' })));
    expect(mensajeDe(enviar)).toContain('1. Funda A: 7 unidades');
    expect(mensajeDe(enviar)).toContain('Módulo: ya, 8 unidades');
    expect(mensajeDe(enviar)).not.toMatch(/ganancia/i);
    await user.click(within(dialogo).getByRole('checkbox', { name: /Incluir la ganancia/ }));
    expect(mensajeDe(enviar)).toContain('Ganancia: $ 4.000');
  });

  it('sin teléfono del taller lo dice, lleva a cargarlo y deja elegir el contacto', async () => {
    mocks.telefono = null;
    const { dialogo } = await abrirResumen();
    expect(within(dialogo).queryByRole('link', { name: 'Enviar al taller' })).not.toBeInTheDocument();
    expect(within(dialogo).getByRole('link', { name: 'Cargarlo en Cuenta' })).toHaveAttribute('href', '/cuenta');
    expect(within(dialogo).getByRole('link', { name: 'Elegir contacto' }).getAttribute('href')).toMatch(/^https:\/\/wa\.me\/\?text=/);
  });

  it('se puede copiar', async () => {
    const { user, dialogo } = await abrirResumen();
    await user.click(within(dialogo).getByRole('button', { name: 'Copiar texto' }));
    expect(await within(dialogo).findByText('Texto copiado')).toBeVisible();
    expect(await navigator.clipboard.readText()).toContain('*Resumen de ventas*');
  });
});
