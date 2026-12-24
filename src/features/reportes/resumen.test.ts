import { describe, expect, it } from 'vitest';
import { armarResumen } from './resumen';
import type { ProductoReporte, ReporteProductos, ReposicionProductos } from './types';

const producto = (nombre: string, unidades: number): ProductoReporte => ({
  articuloId: 1, nombre, categoria: null, stock: 5, unidades, vendido: unidades * 1000, ganancia: unidades * 400, unidadesSinCosto: 0, enReparaciones: 0,
});
const totales = { ventas: 9, unidades: 21, vendido: 21000, ganancia: 8400, unidadesSinCosto: 0 };
const reporte: ReporteProductos = {
  desde: '2026-12-01', hasta: '2026-12-24', totales,
  anterior: { desde: '2026-11-01', hasta: '2026-11-24', totales: { ...totales, vendido: 14000 } },
  usoEnReparacionesDesde: '2026-12-16',
  dias: [{ fecha: '2026-12-18', unidades: 15, vendido: 15000 }, { fecha: '2026-12-19', unidades: 6, vendido: 6000 }],
  productos: [producto('Funda A', 8), producto('Cable C', 6), producto('Vidrio', 4), producto('Cargador', 2), producto('Pin', 1)],
};
const compra = (nombre: string, comprarEl: string, cantidad: number | null) => ({
  articuloId: 1, nombre, categoria: null, stock: 1, stockMinimo: 0, motivo: 'RITMO' as const, unidades: 9, porMes: 9, seAcaba: '2027-01-01', comprarEl, cantidad, costo: null,
});
const reposicion: ReposicionProductos = {
  dias: 60, demora: 7, cobertura: 30, comprar: [compra('Funda A', '2026-12-24', 12), compra('Cable C', '2027-01-05', 6), compra('Pin', '2026-12-24', null)],
  masAdelante: 0, faltanDatos: 0, costoTotal: null, sinCosto: 0, quietosDesde: null, quietos: [], quietosCantidad: 0, quietosCosto: null,
};
const armar = (cambios: Partial<Parameters<typeof armarResumen>[0]> = {}) =>
  armarResumen({ reporte, reposicion, filtro: null, conGanancia: false, hoy: '2026-12-24', ...cambios });

describe('armarResumen', () => {
  it('dice cuánto se vendió, lo que más y lo que menos, el mejor día y qué comprar', () => {
    expect(armar()).toBe([
      '*Resumen de ventas*',
      'Del 1 al 24 de diciembre de 2026',
      '',
      'Vendido: $ 21.000 (+50 % que del 1 al 24 de noviembre)',
      '21 unidades en 9 ventas',
      'Mejor día: viernes 18 de diciembre, $ 15.000',
      '',
      '*Lo más vendido*',
      '1. Funda A: 8 unidades',
      '2. Cable C: 6 unidades',
      '3. Vidrio: 4 unidades',
      '',
      '*Lo menos vendido*',
      'Pin: 1 unidad',
      'Cargador: 2 unidades',
      '',
      '*Para volver a comprar*',
      'Funda A: ya, 12 unidades',
      'Cable C: hasta el 5 de enero, 6 unidades',
      'Pin: ya',
    ].join('\n'));
  });

  it('nombra el año del período anterior solo cuando es otro', () => {
    const enero = { ...reporte, desde: '2027-01-01', hasta: '2027-01-24', anterior: { ...reporte.anterior, desde: '2026-12-01', hasta: '2026-12-24' } };
    expect(armar({ reporte: enero })).toContain('(+50 % que del 1 al 24 de diciembre de 2026)');
    const cruzado = { ...enero, desde: '2027-01-02', hasta: '2027-01-08', anterior: { ...reporte.anterior, desde: '2026-12-26', hasta: '2027-01-01' } };
    expect(armar({ reporte: cruzado })).toContain('que del 26 de diciembre de 2026 al 1 de enero de 2027)');
  });

  it('la ganancia solo va si se pide, y avisa si le falta el costo de algo', () => {
    expect(armar()).not.toMatch(/ganancia/i);
    expect(armar({ conGanancia: true })).toContain('Ganancia: $ 8.400');
    const parcial = { ...reporte, totales: { ...totales, unidadesSinCosto: 3 } };
    expect(armar({ conGanancia: true, reporte: parcial })).toContain('Ganancia: $ 8.400 (sin contar 3 unidades sin costo)');
    const sinCosto = { ...reporte, totales: { ...totales, ganancia: null, unidadesSinCosto: 21 } };
    expect(armar({ conGanancia: true, reporte: sinCosto })).not.toMatch(/ganancia/i);
  });

  it('dice qué filtro tiene, y un solo producto no se compara con sí mismo', () => {
    const uno = { ...reporte, productos: [producto('Funda A', 8)] };
    const texto = armar({ filtro: 'Funda A', reporte: uno });
    expect(texto).toContain('Solo Funda A');
    expect(texto).not.toMatch(/más vendido|menos vendido/);
  });

  it('sin ventas lo dice, y sin datos de compras no inventa', () => {
    const vacio = { ...reporte, totales: { ...totales, ventas: 0, unidades: 0, vendido: 0, ganancia: null }, dias: [], productos: [] };
    expect(armar({ reporte: vacio, reposicion: undefined })).toBe('*Resumen de ventas*\nDel 1 al 24 de diciembre de 2026\n\nNo hubo ventas en este período.');
  });

  it('muchas compras se recortan y dice cuántas quedan', () => {
    const comprar = Array.from({ length: 8 }, (_, i) => compra(`Art ${i}`, '2026-12-24', 1));
    const texto = armar({ reposicion: { ...reposicion, comprar } });
    expect(texto).toContain('Art 4: ya, 1 unidad');
    expect(texto).not.toContain('Art 5');
    expect(texto).toMatch(/Y 3 más, en Números de OrdenFix\.$/);
  });

  it('un nombre con asteriscos no rompe la negrita', () => {
    expect(armar({ reporte: { ...reporte, productos: [producto('Funda *nueva*', 2), producto('Otra', 1)] } })).toContain('Funda nueva: 2 unidades');
  });
});
