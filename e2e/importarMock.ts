import type { Page } from '@playwright/test';
import { mockApi } from './helpers';

const fila = (numero: number, estado: string, datos: Record<string, unknown>) => ({
  fila: numero, estado, nombre: null, costo: null, costoUsd: null, costoAntes: null, costoUsdAntes: null,
  precio: null, precioAntes: null, precioSugerido: false, stock: null, motivo: null, ...datos,
});

/** Un archivo con de todo: dos que sirven, uno que ya está, un título suelto y muchas filas que no se entienden. */
export const mockImportar = async (page: Page) => {
  await mockApi(page);
  const pedidos: string[] = [];
  await page.route(/\/api\/inventario\/importacion(?:[/?]|$)/, async (route) => {
    const url = new URL(route.request().url());
    pedidos.push(url.pathname.split('/importacion')[1] || '/carga');
    if (url.pathname.endsWith('/lectura')) {
      return route.fulfill({ json: {
        hojas: ['Lista'], hoja: 0, filas: 34,
        columnas: [
          { indice: 0, titulo: 'Repuesto', ejemplos: ['Módulo'] }, { indice: 1, titulo: 'Marca', ejemplos: ['Samsung'] },
          { indice: 2, titulo: 'Costo', ejemplos: ['$ 48.500', 'consultar'] }, { indice: 3, titulo: 'Observaciones del proveedor', ejemplos: ['x'] },
        ],
        propuesta: { nombre: 0, sumarAlNombre: [1], costo: 2, stock: null, precio: null, codigo: null, categoria: null, moneda: 'ARS' },
      } });
    }
    if (url.pathname.endsWith('/revision')) {
      return route.fulfill({ json: { filas: [
        fila(2, 'NUEVO', { nombre: 'Módulo Samsung A54 original con marco y pegamento', costo: 48500, precio: 67900, precioSugerido: true, stock: 0 }),
        fila(3, 'NUEVO', { nombre: 'FUNDAS IMPORTADAS', stock: 0 }),
        fila(4, 'CAMBIA', { nombre: 'Cable USB-C', costo: 1200, costoAntes: 1000, precio: 2000 }),
        ...Array.from({ length: 31 }, (_, i) => fila(i + 5, 'PROBLEMA', i % 2
          ? { nombre: `Batería ${i}`, motivo: 'No entendimos el costo: «consultar».' } : { motivo: 'Falta el nombre del artículo.' })),
      ] } });
    }
    return route.fulfill({ json: { nuevos: 1, cambiados: 1, iguales: 0, problemas: 31, omitidos: 1 } });
  });
  return pedidos;
};

export const LISTA = { name: 'lista.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from('PK') };
