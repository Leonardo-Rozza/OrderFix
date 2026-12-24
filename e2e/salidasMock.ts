import type { Page } from '@playwright/test';
import { mockApi } from './helpers';

type Fila = Record<string, unknown> & { id: number; monto: number; categoria: string; estado: string };

/** Salidas con memoria: registrar agrega a la lista, anular la marca, y el total se calcula con las activas. */
export const mockSalidas = async (page: Page) => {
  await mockApi(page);
  const salidas: Fila[] = [];
  // Con el final del segmento: Vite también sirve `features/salidas/api/salidas.queries.ts`.
  await page.route(/\/api\/salidas(?:[/?]|$)/, async (route) => {
    const request = route.request();
    const { pathname, searchParams } = new URL(request.url());
    if (request.method() === 'GET' && pathname.endsWith('/resumen')) {
      const activas = salidas.filter(({ estado }) => estado === 'ACTIVA');
      const de = (categoria: string) => activas.filter((s) => s.categoria === categoria).reduce((suma, { monto }) => suma + monto, 0);
      return route.fulfill({ json: {
        desde: searchParams.get('desde'), hasta: searchParams.get('hasta'),
        total: activas.reduce((suma, { monto }) => suma + monto, 0), cantidad: activas.length, porMetodo: {},
        porCategoria: Object.fromEntries(['MERCADERIA', 'ENVIOS', 'SERVICIOS', 'SUELDOS', 'RETIRO', 'OTRO'].map((c) => [c, de(c)])),
      } });
    }
    if (request.method() === 'GET') {
      const categoria = searchParams.get('categoria');
      const content = salidas.filter((s) => !categoria || s.categoria === categoria);
      return route.fulfill({ json: { content, page: { size: 20, number: 0, totalElements: content.length, totalPages: content.length ? 1 : 0 } } });
    }
    const cuerpo = request.postDataJSON();
    if (pathname.endsWith('/anulacion')) {
      const salida = salidas.find(({ id }) => id === Number(pathname.split('/').at(-2)))!;
      Object.assign(salida, {
        estado: 'ANULADA', anuladaAt: '2026-12-24T12:00:00', anuladaPor: 'Administrador OrdenFix', motivoAnulacion: cuerpo.motivo, puedeAnular: false,
      });
      return route.fulfill({ json: salida });
    }
    const salida: Fila = {
      id: salidas.length + 1, fecha: cuerpo.fecha, monto: cuerpo.monto, metodo: cuerpo.metodo, categoria: cuerpo.categoria,
      detalle: cuerpo.detalle ?? null, registradaPor: 'Administrador OrdenFix', registradaAt: '2026-12-24T11:00:00', estado: 'ACTIVA',
      anuladaAt: null, anuladaPor: null, motivoAnulacion: null, puedeAnular: true,
    };
    salidas.unshift(salida);
    return route.fulfill({ status: 201, json: salida });
  });
};
