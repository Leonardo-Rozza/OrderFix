import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { entrarComo } from '../test/entrarComo';
import { renderWithProviders } from '../test/renderWithProviders';
import { API, server } from '../test/server';
import { columnClasses } from '../test/tableColumns';
import { authStore } from '../store/auth.store';

// The layout is the real one: what is checked here is the page and the layout together.
vi.mock('../components/TopBar', () => ({ TopBar: () => null }));
vi.mock('../components/Navbar', () => ({ Navbar: () => null }));
vi.mock('../components/BottomNav', () => ({ BottomNav: () => null }));
vi.mock('../api/queries/suscripcion.queries', async (original) => ({
  ...await original<typeof import('../api/queries/suscripcion.queries')>(),
  useFunciones: () => ({ inventario: true, cobros: true, ventas: true, salidas: true, arqueos: true, empleadosMultiples: true }),
}));

import { NumerosPage } from './NumerosPage';
import { InventarioPage } from './InventarioPage';
import { RepuestosPage } from './RepuestosPage';
import { VentasPage } from '../features/ventas/pages/VentasPage';
import { SalidasPage } from '../features/salidas/pages/SalidasPage';
import { CierreCajaPage } from '../features/arqueos/pages/CierreCajaPage';
import { UsuariosPage } from './UsuariosPage';
import { ClientesPage } from '../features/clientes/pages/ClientesPage';
import { EquiposPage } from '../features/equipos/pages/EquiposPage';
import { ReparacionesPage } from '../features/reparaciones/pages/ReparacionesPage';

const paged = (content: unknown[]) => ({
  content, page: { number: 0, size: 20, totalElements: content.length, totalPages: 1 },
});
const reparacion = {
  id: 7, equipoId: 3, equipoMarca: 'Apple', equipoModelo: 'iPhone 13', clienteNombre: 'Ana', clienteApellido: 'Pérez',
  descripcionProblema: 'No enciende', estado: 'INGRESADO', numeroOrden: 'ORD-2026-0007', precioEstimado: 50000, precioFinal: null,
  total: 50000, cobrado: 0, saldo: 50000, excedente: 0, requiereRevision: false, estadoPago: 'SIN_COBRAR',
};

beforeEach(() => {
  entrarComo('ROLE_ADMIN');
  server.use(
    http.get(`${API}/clientes`, () => HttpResponse.json(paged([
      { id: 1, nombre: 'Ana', apellido: 'Pérez', telefono: '1122334455', email: null, equiposCount: 2, reparacionesCount: 3, ultimaVisita: '2026-12-01' },
    ]))),
    http.get(`${API}/repuestos`, () => HttpResponse.json(paged([
      { id: 3, nombre: 'Módulo pantalla', descripcion: 'OLED', precio: 8000, reparacionId: null },
    ]))),
    http.get(`${API}/inventario`, () => HttpResponse.json(paged([
      { id: 1, nombre: 'Pantalla OLED', sku: 'OLED-001', descripcion: null, precio: 8500, costo: null, stock: 6, stockMinimo: 2, stockBajo: false, activo: true, enUso: false },
    ]))),
    http.get(`${API}/usuarios`, () => HttpResponse.json([
      { id: 2, username: 'tecnico', email: 'tecnico@taller.com', role: 'USER', active: true },
    ])),
    http.get(`${API}/reparaciones`, () => HttpResponse.json(paged([reparacion]))),
    http.get(`${API}/caja`, () => HttpResponse.json({
      desde: '2026-12-20', hasta: '2026-12-20', totalCobrado: 5000, cantidad: 1, porMetodo: { EFECTIVO: 5000 },
      cobros: [{ id: 1, reparacionId: 7, fecha: '2026-12-20', metodo: 'EFECTIVO', monto: 5000 }],
    })),
    // Everything else answers with an error: these checks need only the list itself.
    http.get(`${API}/*`, () => HttpResponse.json({}, { status: 404 })),
  );
});
afterEach(() => authStore.getState().logout());

/** The tabbed page needs its `:tab` segment; the rest match anything. */
const routeFor = (url: string) => (url.startsWith('/numeros/') ? '/numeros/:tab' : '*');

describe('section title', () => {
  it.each<[string, string, ReactElement]>([
    ['Clientes', '/clientes', <ClientesPage />],
    ['Equipos', '/equipos', <EquiposPage />],
    ['Repuestos', '/repuestos', <RepuestosPage />],
    ['Inventario', '/inventario', <InventarioPage />],
    ['Ventas', '/ventas', <VentasPage />],
    ['Salidas', '/salidas', <SalidasPage />],
    ['Cierre de caja', '/salidas/cierre', <CierreCajaPage />],
    ['Reparaciones', '/reparaciones', <ReparacionesPage />],
    ['Empleados', '/usuarios', <UsuariosPage />],
    ['Números', '/numeros/cobros', <NumerosPage />],
    ['Números', '/numeros/ganancias', <NumerosPage />],
  ])('%s draws one h1, visible from lg', (title, url, page) => {
    renderWithProviders(page, { initialEntries: [url], routePath: routeFor(url) });
    const headings = screen.getAllByRole('heading', { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveTextContent(title);
    expect(headings[0]).toHaveClass('font-display', 'lg:not-sr-only');
  });
});

describe('Cobros order', () => {
  it('goes from the charges to the payment details, on every screen size', async () => {
    renderWithProviders(<NumerosPage />, { initialEntries: ['/numeros/cobros'], routePath: '/numeros/:tab' });
    const blocks = [
      screen.getByRole('button', { name: /Período:/ }),
      await screen.findByText('Reparación #7'),
      screen.getByRole('region', { name: 'Datos para cobrar' }),
    ];
    blocks.slice(1).forEach((block, i) => {
      expect(blocks[i].compareDocumentPosition(block) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
  });
});

describe('table columns', () => {
  it.each<[string, string, ReactElement, string, () => Promise<Element[]>]>([
    ['Clientes', '/clientes', <ClientesPage />, 'Cliente',
      async () => Array.from((await screen.findByRole('button', { name: /Ver ficha de Ana/ })).children)],
    ['Repuestos', '/repuestos', <RepuestosPage />, 'Repuesto',
      async () => Array.from((await screen.findByText('Módulo pantalla')).parentElement!.parentElement!.children)],
    ['Inventario', '/inventario', <InventarioPage />, 'Artículo',
      async () => Array.from((await screen.findByText('Pantalla OLED')).closest('[data-articulo]')!.firstElementChild!.children)],
    ['Empleados', '/usuarios', <UsuariosPage />, 'Nombre',
      async () => Array.from((await screen.findByText('tecnico')).closest('[data-usuario-id]')!.children)],
    ['Cobros', '/numeros/cobros', <NumerosPage />, 'Origen y fecha',
      async () => Array.from((await screen.findByText('Reparación #7')).parentElement!.parentElement!.children)],
    ['Reparaciones', '/reparaciones?vista=list', <ReparacionesPage />, 'Equipo / Cliente',
      // The first child is the button that covers the row.
      async () => Array.from((await screen.findByRole('button', { name: /Abrir reparación/ })).parentElement!.children).slice(1)],
  ])('%s: header and rows share width and alignment', async (_name, url, page, firstHeader, findCells) => {
    renderWithProviders(page, { initialEntries: [url], routePath: routeFor(url) });
    const cells = await findCells();
    const header = Array.from(screen.getByText(firstHeader, { selector: 'div' }).parentElement!.children);
    expect(header.length).toBeGreaterThan(2);
    expect(cells.map(columnClasses)).toEqual(header.map(columnClasses));
    // Every column states its width: the template is what keeps header and rows in line.
    for (const cell of header) expect(columnClasses(cell)).not.toEqual([]);
  });
});

describe('page frame', () => {
  it.each([
    'pages/DashboardPage', 'features/clientes/pages/ClientesPage', 'features/equipos/pages/EquiposPage',
    'features/reparaciones/pages/ReparacionesPage', 'features/reparaciones/pages/ReparacionDetallePage',
    'features/reparaciones/pages/AvisosPendientesPage', 'pages/RepuestosPage', 'pages/InventarioPage', 'features/ventas/pages/VentasPage', 'features/salidas/pages/SalidasPage', 'features/arqueos/pages/CierreCajaPage', 'pages/UsuariosPage',
    'pages/NumerosPage', 'features/numeros/components/CobrosTab', 'features/numeros/components/GananciasTab', 'pages/PlanesPage', 'pages/AccountPage', 'pages/AccountExportPage',
    'pages/AccountClosurePage', 'pages/AccountAccessExitPage',
  ])('%s leaves the outer width to the layout and does not enter with an animation', (file) => {
    const classes = readFileSync(resolve(process.cwd(), 'src', `${file}.tsx`), 'utf8').match(/className="[^"]*"/g) ?? [];
    // `max-w-md` is the small centered state ("Solo para administradores"), not a page width.
    // The two exit forms are a single narrow column, centred so they do not hug the left edge.
    const narrowForm = /Account(Closure|AccessExit)Page$/.test(file);
    const containers = classes.filter((name) => !name.includes('max-w-md') && !(narrowForm && name.includes('mx-auto w-full max-w-3xl')));
    expect(containers.filter((name) => /mx-auto.*max-w-/.test(name))).toEqual([]);
    expect(containers.filter((name) => name.includes('ofx-in'))).toEqual([]);
  });
});
