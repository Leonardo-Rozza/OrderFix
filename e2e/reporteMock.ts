import type { Page } from '@playwright/test';
import { mockApi } from './helpers';

const producto = (articuloId: number, nombre: string, categoria: string | null, unidades: number) => ({
  articuloId, nombre, categoria, stock: 5, unidades, vendido: unidades * 1000, ganancia: unidades * 400, unidadesSinCosto: 0, enReparaciones: 0,
});
const PRODUCTOS = [producto(1, 'Funda silicona iPhone 13', 'Fundas', 9), producto(2, 'Vidrio templado', 'Vidrios', 6), producto(3, 'Cable USB-C', null, 1)];
const sumar = (productos: typeof PRODUCTOS) => {
  const unidades = productos.reduce((suma, p) => suma + p.unidades, 0);
  return { ventas: unidades, unidades, vendido: unidades * 1000, ganancia: unidades * 400, unidadesSinCosto: 0 };
};

/** Reporte de productos que responde a los filtros, como el servidor. */
export const mockReporte = async (page: Page) => {
  await mockApi(page);
  await page.route(/\/api\/inventario\/categorias$/, (route) => route.fulfill({ json: [{ nombre: 'Fundas', articulos: 1 }, { nombre: 'Vidrios', articulos: 1 }] }));
  await page.route(/\/api\/inventario\/1$/, (route) => route.fulfill({ json: { id: 1, nombre: 'Funda silicona iPhone 13' } }));
  await page.route(/\/api\/reportes\/productos/, (route) => {
    const params = new URL(route.request().url()).searchParams;
    const productos = PRODUCTOS.filter((p) => (
      (!params.get('articuloId') || p.articuloId === Number(params.get('articuloId')))
      && (!params.get('categoria') || p.categoria === params.get('categoria'))
    ));
    const totales = sumar(productos);
    return route.fulfill({ json: {
      desde: params.get('desde'), hasta: params.get('hasta'), calculado: `${params.get('hasta')}T12:00:00`, enCurso: true, ventasDesde: '2026-06-01', totales,
      anterior: { desde: '2026-11-01', hasta: '2026-11-24', completo: true, totales: { ...totales, vendido: totales.vendido / 2 } },
      usoEnReparacionesDesde: '2026-12-16', productos,
      dias: [{ fecha: '2026-12-04', unidades: 1, vendido: 1000 }, { fecha: '2026-12-18', unidades: totales.unidades - 1, vendido: totales.vendido - 1000 }],
    } });
  });
  await page.route(/\/api\/reportes\/reposicion/, (route) => route.fulfill({ json: {
    dias: 60, demora: Number(new URL(route.request().url()).searchParams.get('demora')), cobertura: 30,
    comprar: [{ articuloId: 1, nombre: 'Funda silicona iPhone 13', categoria: 'Fundas', stock: 5, stockMinimo: 1, motivo: 'RITMO', unidades: 9, porMes: 9, seAcaba: '2027-01-10', comprarEl: '2027-01-02', prioridad: 'BAJA', cantidad: 9, costo: 34200 }],
    masAdelante: 0, faltanDatos: 1, costoTotal: 34200, sinCosto: 0, quietosDesde: null, quietos: [], quietosCantidad: 0, quietosCosto: null, quietosSinCosto: 0,
  } }));
};
