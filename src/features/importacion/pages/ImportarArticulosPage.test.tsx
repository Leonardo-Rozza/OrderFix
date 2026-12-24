import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { apiClient } from '../../../api/axios';
import { entrarComo } from '../../../test/entrarComo';
import { CONFIG_OFICIAL, SIN_RECARGO, mockPreciosConfig } from '../../../test/preciosFixtures';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { API, server } from '../../../test/server';
import { authStore } from '../../../store/auth.store';
import type { FilaRevisada, LecturaExcel, OpcionesImportacion } from '../types';

vi.mock('../../../layouts/DashboardLayout', () => ({ DashboardLayout: ({ children }: { children: ReactNode }) => <>{children}</> }));
const plan = vi.hoisted(() => ({ inventario: true, isLoading: false, isError: false }));
vi.mock('../../../api/queries/suscripcion.queries', () => ({ useFunciones: () => plan }));

import { ImportarArticulosPage } from './ImportarArticulosPage';

const lectura: LecturaExcel = {
  hojas: ['Lista', 'Vieja'], hoja: 0, filas: 4,
  columnas: [
    { indice: 0, titulo: 'Descripción', ejemplos: ['Funda', 'Cable'] },
    { indice: 1, titulo: 'Precio', ejemplos: ['1500,5'] },
    { indice: 2, titulo: null, ejemplos: ['3'] },
    { indice: 3, titulo: 'Proveedor', ejemplos: ['Sur'] },
  ],
  propuesta: { nombre: 0, costo: null, stock: null, precio: null, codigo: null, categoria: null, moneda: 'ARS', sumarAlNombre: [] },
};
const fila = (numero: number, estado: FilaRevisada['estado'], datos: Partial<FilaRevisada> = {}): FilaRevisada => ({
  fila: numero, estado, nombre: `Artículo ${numero}`, costo: 1000, costoUsd: null, costoAntes: null, costoUsdAntes: null,
  precio: 1400, precioAntes: null, precioSugerido: false, stock: estado === 'NUEVO' ? 3 : null, motivo: null, ...datos,
});
const FILAS = [
  fila(2, 'NUEVO', { precioSugerido: true }), fila(3, 'NUEVO', { costo: null, precio: null }),
  fila(4, 'CAMBIA', { costo: 1200, costoAntes: 1000 }), fila(5, 'IGUAL'),
  fila(6, 'PROBLEMA', { nombre: 'Pin', costo: null, precio: null, motivo: 'No entendimos el costo: «consultar».' }),
];

interface Pedido { paso: string; archivo: string; hoja?: number; opciones: OpcionesImportacion | null }
let pedidos: Pedido[] = [];
const leerTexto = (blob: Blob) => new Promise<string>((resolve) => {
  const lector = new FileReader();
  lector.onload = () => resolve(String(lector.result));
  lector.readAsText(blob);
});
const enviar = apiClient.post.bind(apiClient);
/** jsdom no serializa archivos en un formulario: lo que se manda se mira antes de que salga. */
const anotar = () => vi.spyOn(apiClient, 'post').mockImplementation(async (url, datos, config) => {
  const formulario = datos as FormData;
  const opciones = formulario.get('opciones') as Blob | null;
  pedidos.push({
    paso: url.replace('/inventario/importacion', '') || '/carga',
    archivo: (formulario.get('file') as File).name,
    hoja: (config?.params as { hoja?: number } | undefined)?.hoja,
    opciones: opciones ? JSON.parse(await leerTexto(opciones)) as OpcionesImportacion : null,
  });
  return enviar(url, {}, config);
});
const servir = (filas = FILAS) => server.use(
  http.post(`${API}/inventario/importacion/lectura`, () => HttpResponse.json(lectura)),
  http.post(`${API}/inventario/importacion/revision`, () => HttpResponse.json({ filas })),
  http.post(`${API}/inventario/importacion`, () => HttpResponse.json({ nuevos: 1, cambiados: 1, iguales: 1, problemas: 1, omitidos: 1 })),
);
const excel = (nombre = 'lista.xlsx') => new File(['PK'], nombre);
const abrir = () => {
  const vista = renderWithProviders(<ImportarArticulosPage />, {
    initialEntries: ['/inventario/importar'], routePath: '/inventario/importar', additionalRoutes: [{ path: '/inventario', element: <p>El inventario</p> }],
  });
  return { user: userEvent.setup({ applyAccept: false }), ...vista };
};
type Usuario = ReturnType<typeof abrir>['user'];
const hastaRevision = async (user: Usuario) => {
  await user.upload(screen.getByLabelText('Elegir archivo'), excel());
  await user.selectOptions(await screen.findByLabelText('Costo'), 'Precio');
  await user.click(screen.getByRole('button', { name: 'Revisar antes de cargar' }));
  return screen.findByRole('heading', { name: /así va a quedar/i });
};
const texto = (elemento: HTMLElement) => (elemento.textContent ?? '').replace(/\u00a0/g, ' ');

beforeEach(() => {
  entrarComo('ROLE_ADMIN');
  Object.assign(plan, { inventario: true, isLoading: false, isError: false });
  window.localStorage.removeItem('ordenfix-precio-con-costo');
  window.scrollTo = vi.fn();
  pedidos = [];
  mockPreciosConfig(CONFIG_OFICIAL);
  servir();
  anotar();
});
afterEach(() => {
  vi.restoreAllMocks();
  act(() => authStore.getState().logout());
});

describe('Cargar artículos desde Excel', () => {
  it('ofrece la plantilla y explica un archivo que no sirve sin mandarlo', async () => {
    const { user } = abrir();
    expect(screen.getByRole('link', { name: 'Descargar plantilla' })).toHaveAttribute('href', '/plantilla-articulos.xlsx');
    await user.upload(screen.getByLabelText('Elegir archivo'), excel('lista.csv'));
    expect(await screen.findByRole('alert')).toHaveTextContent(/tiene que ser un Excel \.xlsx/i);
    expect(pedidos).toEqual([]);
  });

  it('muestra las columnas propuestas, con ejemplos, y dice cuáles no se usan', async () => {
    const { user } = abrir();
    await user.upload(screen.getByLabelText('Elegir archivo'), excel());
    expect(await screen.findByLabelText(/^Artículo/)).toHaveValue('0');
    expect(screen.getByText('Por ejemplo: Funda · Cable')).toBeVisible();
    expect(screen.getByText('No se usan: Precio, Columna C, Proveedor.')).toBeVisible();

    await user.selectOptions(screen.getByLabelText('Costo'), 'Precio');
    await user.selectOptions(screen.getByLabelText('Precio de venta'), 'Precio');
    expect(screen.getByText('Elegiste la misma columna para Costo y Precio de venta.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Revisar antes de cargar' })).toBeDisabled();

    await user.selectOptions(screen.getByLabelText('Hoja'), 'Vieja');
    await waitFor(() => expect(pedidos.at(-1)).toMatchObject({ paso: '/lectura', archivo: 'lista.xlsx', hoja: 1 }));
  });

  it('revisa, deja sacar filas y carga justo lo que se ve', async () => {
    const { user } = abrir();
    await hastaRevision(user);
    expect(pedidos.at(-1)?.opciones).toMatchObject({ hoja: 0, nombre: 0, costo: 1, stock: null, moneda: 'ARS', cambiarPrecio: false });
    const filas = screen.getByRole('region', { name: 'Filas del archivo' });
    expect(texto(filas)).toMatch(/Artículo 2.*Costo \$ 1\.000.*Precio \$ 1\.400 \(sugerido\).*Stock 3/);
    expect(screen.getByText(/1 nuevo no trae costo/)).toBeVisible();
    expect(screen.getByText(/1 nuevo queda sin precio de venta/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Cargar 2 artículos y actualizar 1' })).toBeEnabled();

    await user.click(screen.getByRole('button', { name: 'Con problemas (1)' }));
    expect(within(filas).getByText('No entendimos el costo: «consultar».')).toBeVisible();
    expect(within(filas).queryByRole('checkbox')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Nuevos (2)' }));
    await user.click(within(filas).getByRole('checkbox', { name: /Artículo 3/ }));
    await user.click(screen.getByRole('button', { name: 'Cargar 1 artículo y actualizar 1' }));

    expect(await screen.findByRole('heading', { name: '1 artículo nuevo y 1 actualizado' })).toBeVisible();
    expect(pedidos.at(-1)).toMatchObject({ paso: '/carga', opciones: { omitir: [3], costo: 1 } });
    await user.click(screen.getByRole('link', { name: 'Ver el inventario' }));
    expect(screen.getByText('El inventario')).toBeVisible();
  });

  it('deja sin marcar las filas que parecen un título de la lista, y lo dice', async () => {
    servir([...FILAS, fila(7, 'NUEVO', { nombre: 'FUNDAS', costo: null, precio: null, stock: 0 })]);
    const { user } = abrir();
    await hastaRevision(user);
    expect(await screen.findByText(/1 fila tiene solo el nombre y la dejamos sin marcar/)).toBeVisible();
    const titulo = screen.getByRole('checkbox', { name: /FUNDAS/ });
    expect(titulo).not.toBeChecked();
    expect(screen.getByRole('button', { name: 'Cargar 2 artículos y actualizar 1' })).toBeEnabled();
    await user.click(titulo);
    expect(screen.getByRole('button', { name: 'Cargar 3 artículos y actualizar 1' })).toBeEnabled();
  });

  it('suma otras columnas al nombre y deja de usarlas si pasan a ser otro dato', async () => {
    const { user } = abrir();
    await user.upload(screen.getByLabelText('Elegir archivo'), excel());
    await user.click(await screen.findByRole('checkbox', { name: 'Proveedor' }));
    await user.click(screen.getByRole('checkbox', { name: 'Columna C' }));
    expect(screen.getByText('El nombre queda: Descripción + Proveedor + Columna C.')).toBeVisible();
    expect(screen.getByText('No se usan: Precio.')).toBeVisible();
    await user.selectOptions(screen.getByLabelText('Stock'), 'Columna C');
    await user.click(screen.getByRole('button', { name: 'Revisar antes de cargar' }));
    await screen.findByRole('heading', { name: /así va a quedar/i });
    expect(pedidos.at(-1)?.opciones).toMatchObject({ sumarAlNombre: [3], stock: 2 });
  });

  it('con un archivo casi todo roto resume por qué, dice cómo seguir y no deja cargar nada', async () => {
    servir(Array.from({ length: 199 }, (_, i) => fila(i + 2, 'PROBLEMA', {
      motivo: i < 120 ? `No entendimos el costo: «consultar ${i}».` : `Está repetido: ya aparece en la fila ${i}.`,
    })));
    const { user } = abrir();
    await hastaRevision(user);
    expect(within(screen.getByRole('list', { name: 'Motivos' })).getAllByRole('listitem').map(texto))
      .toEqual(['120 filas: No entendimos el costo', '79 filas: Está repetido']);
    expect(screen.getByText(/volvé y sumalos al nombre/i)).toBeVisible();
    expect(screen.getByText(/en Costo elegí «No está en el archivo»/)).toBeVisible();
    expect(screen.getByText('No hay nada para cargar en este archivo.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Cargar artículos' })).toBeDisabled();
  });

  it('pregunta una sola vez por el precio de los que ya están, y lo recuerda para el próximo archivo', async () => {
    const { user, unmount } = abrir();
    await hastaRevision(user);
    await user.click(screen.getByRole('checkbox', { name: /cambiar también el precio de venta/i }));
    await waitFor(() => expect(pedidos.at(-1)).toMatchObject({ paso: '/revision', opciones: { cambiarPrecio: true } }));
    await waitFor(() => expect(screen.getByRole('checkbox', { name: /cambiar también el precio de venta/i })).toBeChecked());

    unmount();
    const otra = abrir();
    await hastaRevision(otra.user);
    expect(pedidos.at(-1)?.opciones?.cambiarPrecio).toBe(true);
  });

  it('si no se pudo cargar lo dice y deja reintentar sin perder lo elegido', async () => {
    const { user } = abrir();
    await hastaRevision(user);
    server.use(http.post(`${API}/inventario/importacion`, () => new HttpResponse(null, { status: 500 })));
    await user.click(screen.getByRole('button', { name: /^Cargar 2/ }));
    expect(await screen.findByRole('alert')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Cargar 2 artículos y actualizar 1' })).toBeEnabled();
  });

  it('muestra el motivo del servidor cuando el archivo no se puede abrir', async () => {
    server.use(http.post(`${API}/inventario/importacion/lectura`, () => HttpResponse.json({ code: 'EXCEL_ILEGIBLE', message: 'No pudimos abrir el archivo.' }, { status: 400 })));
    const { user } = abrir();
    await user.upload(screen.getByLabelText('Elegir archivo'), excel());
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos abrir el archivo.');
  });

  it('sin recargo ofrece definirlo, y con muchas filas las muestra de a tandas', async () => {
    mockPreciosConfig(SIN_RECARGO);
    servir(Array.from({ length: 120 }, (_, i) => fila(i + 2, 'NUEVO', { precio: null })));
    const { user } = abrir();
    await hastaRevision(user);
    expect(await screen.findByRole('button', { name: 'Definir mi recargo' })).toBeVisible();
    expect(screen.queryByRole('checkbox', { name: /cambiar también el precio/i })).not.toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(50);
    await user.click(screen.getByRole('button', { name: 'Ver más (70)' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(100);
    await user.click(screen.getByRole('checkbox', { name: 'Incluir los 120' }));
    expect(screen.getByText('Sacaste todas las filas: marcá al menos una.')).toBeVisible();
  });

  it('un empleado, o un taller sin PRO, vuelve al inventario', () => {
    entrarComo('ROLE_USER');
    const { unmount } = abrir();
    expect(screen.getByText('El inventario')).toBeVisible();
    unmount();
    entrarComo('ROLE_ADMIN');
    plan.inventario = false;
    abrir();
    expect(screen.getByText('El inventario')).toBeVisible();
  });
});
