import type { Page } from '@playwright/test';
import { mockApi } from './helpers';

const articulo = (id: number, nombre: string, precio: number, stock: number, sku: string | null = null) => ({
  id, nombre, sku, precio, costo: null, stock, stockMinimo: 2, stockBajo: stock <= 2, proveedor: null, activo: true,
});

/** Inventario y ventas con memoria: vender agrega a la lista, anular la marca y la lista se vuelve a leer. */
export const mockVentas = async (page: Page) => {
  const articulos = [articulo(1, 'Funda iPhone 13', 8500, 10), articulo(2, 'Vidrio templado', 6000, 1, '7790001234567')];
  await mockApi(page, { articulos });
  const ventas: Array<Record<string, unknown> & { id: number }> = [];

  // Con el final del segmento: Vite también sirve `features/ventas/api/ventas.queries.ts`.
  await page.route(/\/api\/ventas(?:[/?]|$)/, async (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    if (request.method() === 'GET') {
      return route.fulfill({ json: { content: ventas, page: { size: 20, number: 0, totalElements: ventas.length, totalPages: ventas.length ? 1 : 0 } } });
    }
    const cuerpo = request.postDataJSON();
    if (pathname.endsWith('/anulacion')) {
      const venta = ventas.find(({ id }) => id === Number(pathname.split('/').at(-2)))!;
      Object.assign(venta, {
        estado: 'ANULADA', anuladaAt: '2026-12-24T12:00:00', anuladaPor: 'Administrador OrdenFix',
        motivoAnulacion: cuerpo.motivo, stockDevuelto: cuerpo.devolverStock, puedeAnular: false,
      });
      return route.fulfill({ json: venta });
    }
    const items = cuerpo.items.map((item: { articuloId?: number; nombre?: string; cantidad: number; precio: number }) => ({
      articuloId: item.articuloId ?? null,
      nombre: item.nombre ?? articulos.find(({ id }) => id === item.articuloId)?.nombre,
      cantidad: item.cantidad, precio: item.precio, subtotal: item.cantidad * item.precio, costo: null,
    }));
    const venta = {
      id: ventas.length + 1, numero: ventas.length + 1, fecha: '2026-12-24T11:00:00',
      total: items.reduce((suma: number, { subtotal }: { subtotal: number }) => suma + subtotal, 0),
      metodo: cuerpo.metodo, referencia: cuerpo.referencia ?? null, vendedor: 'Administrador OrdenFix', estado: 'ACTIVA',
      anuladaAt: null, anuladaPor: null, motivoAnulacion: null, stockDevuelto: false, puedeAnular: true, items,
    };
    ventas.unshift(venta);
    return route.fulfill({ status: 201, json: venta });
  });
};
