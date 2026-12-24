import { describe, expect, it } from 'vitest';
import { armarResumen, delPeriodo } from './resumen';
import type { Prioridad, ProductoReporte, ReporteProductos, ReposicionProductos } from './types';

const producto = (nombre: string, unidades: number): ProductoReporte => ({
  articuloId: 1, nombre, categoria: null, stock: 5, unidades, vendido: unidades * 1000, ganancia: unidades * 400, unidadesSinCosto: 0, enReparaciones: 0,
});
const totales = { ventas: 12, unidades: 21, vendido: 21000, ganancia: 8400, unidadesSinCosto: 0 };
const reporte: ReporteProductos = {
  desde: '2026-12-01', hasta: '2026-12-24', calculado: '2026-12-24T18:30:12', enCurso: true, totales, ventasDesde: '2026-06-01',
  anterior: { desde: '2026-11-01', hasta: '2026-11-24', completo: true, totales: { ...totales, vendido: 14000 } },
  usoEnReparacionesDesde: '2026-12-16',
  dias: [{ fecha: '2026-12-18', unidades: 15, vendido: 15000 }, { fecha: '2026-12-19', unidades: 6, vendido: 6000 }],
  productos: [producto('Funda A', 8), producto('Cable C', 6), producto('Vidrio', 4), producto('Cargador', 2), producto('Pin', 1)],
};
const compra = (nombre: string, prioridad: Prioridad, comprarEl: string, cantidad: number | null) => ({
  articuloId: 1, nombre, categoria: null, stock: 1, stockMinimo: 0, motivo: 'RITMO' as const, unidades: 9, porMes: 9, seAcaba: '2027-01-01', comprarEl, prioridad, cantidad, costo: null,
});
const reposicion: ReposicionProductos = {
  dias: 60, demora: 7, cobertura: 30,
  comprar: [compra('Funda A', 'ALTA', '2026-12-24', 12), compra('Pin', 'ALTA', '2026-12-24', null), compra('Cable C', 'BAJA', '2027-01-05', 1)],
  masAdelante: 0, faltanDatos: 0, costoTotal: null, sinCosto: 0, quietosDesde: null, quietos: [], quietosCantidad: 0, quietosCosto: null, quietosSinCosto: 0,
};
const armar = (cambios: Partial<Parameters<typeof armarResumen>[0]> = {}) =>
  armarResumen({ reporte, reposicion, taller: 'Celulares Sur', filtro: null, conGanancia: false, ...cambios });

describe('delPeriodo', () => {
  const de = (desde: string, hasta: string, enCurso = false) => delPeriodo({ desde, hasta, enCurso });

  it('nombra el mes si es un mes, entero o en curso; si no, los días', () => {
    expect(de('2026-12-01', '2026-12-24', true)).toBe('de diciembre de 2026');
    expect(de('2026-02-01', '2026-02-28')).toBe('de febrero de 2026');
    expect(de('2026-11-01', '2026-11-24')).toBe('del 1 al 24 de noviembre de 2026');
    expect(de('2026-12-24', '2026-12-24')).toBe('del 24 de diciembre de 2026');
  });
});

describe('armarResumen', () => {
  it('lleva cinco datos: lo vendido, el mejor día, lo que más, lo que menos y la recomendación de compra', () => {
    expect(armar()).toBe([
      '*Resumen de ventas de diciembre de 2026*',
      'Celulares Sur',
      'Del 1 al 24 de diciembre de 2026, hasta las 18:30 de hoy',
      '',
      '*Vendido*',
      '$ 21.000 en 12 ventas (21 unidades)',
      'Promedio por venta: $ 1.750',
      'Del 1 al 24 de noviembre, a la misma hora: $ 14.000 (+50 %)',
      '',
      '*Mejor día*',
      'Viernes 18 de diciembre: $ 15.000',
      '',
      '*Lo que más se vendió*',
      '1. Funda A: 8 unidades',
      '2. Cable C: 6 unidades',
      '3. Vidrio: 4 unidades',
      '',
      '*Lo que menos se vendió*',
      'Pin: 1 unidad',
      'Cargador: 2 unidades',
      '',
      '*Recomendación de compra*',
      'Funda A: prioridad alta, unas 12 unidades',
      'Pin: prioridad alta',
      'Cable C: antes del 5 de enero, una unidad',
      'Es una estimación según lo que registraste.',
    ].join('\n'));
  });

  it('un período cerrado no habla de horas, y si no es un mes lo dice el título', () => {
    const texto = armar({ reporte: { ...reporte, desde: '2026-12-05', hasta: '2026-12-12', enCurso: false } });
    expect(texto).toMatch(/^\*Resumen de ventas del 5 al 12 de diciembre de 2026\*\nCelulares Sur\n\n\*Vendido\*/);
    expect(texto).not.toMatch(/hora|hasta las/);
  });

  it('nombra el año del período anterior solo cuando es otro', () => {
    const enero = { ...reporte, desde: '2027-01-01', hasta: '2027-01-24', anterior: { ...reporte.anterior, desde: '2026-12-01', hasta: '2026-12-24' } };
    expect(armar({ reporte: enero })).toContain('Del 1 al 24 de diciembre de 2026, a la misma hora: $ 14.000');
  });

  it('no compara sin respaldo: ni con días sin registro ni con un puñado de ventas', () => {
    const sinHistoria = { ...reporte, anterior: { ...reporte.anterior, completo: false } };
    expect(armar({ reporte: sinHistoria })).not.toMatch(/noviembre|%/);
    const pocas = { ...reporte, totales: { ...totales, ventas: 4 } };
    expect(armar({ reporte: pocas })).toContain('a la misma hora: $ 14.000\n');
    expect(armar({ reporte: pocas })).not.toContain('%');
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
    const texto = armar({ filtro: 'Funda A', reporte: { ...reporte, productos: [producto('Funda A', 8)] } });
    expect(texto).toContain('Solo Funda A');
    expect(texto).not.toMatch(/más se vendió|menos se vendió/);
  });

  it('sin ventas lo dice, y sin datos de compras no inventa', () => {
    const vacio = { ...reporte, totales: { ...totales, ventas: 0, unidades: 0, vendido: 0, ganancia: null }, dias: [], productos: [] };
    expect(armar({ reporte: vacio, reposicion: undefined, taller: null }))
      .toBe('*Resumen de ventas de diciembre de 2026*\nDel 1 al 24 de diciembre de 2026, hasta las 18:30 de hoy\n\nNo hay ventas de mostrador en este período.');
  });

  it('muchas compras se recortan y dice cuántas quedan', () => {
    const comprar = Array.from({ length: 8 }, (_, i) => compra(`Art ${i}`, 'ALTA', '2026-12-24', 1));
    const texto = armar({ reposicion: { ...reposicion, comprar } });
    expect(texto).toContain('Art 2: prioridad alta, una unidad\nY 5 más en OrdenFix, en Números.');
    expect(texto).not.toContain('Art 3');
  });

  it('un nombre con asteriscos no rompe la negrita', () => {
    expect(armar({ reporte: { ...reporte, productos: [producto('Funda *nueva*', 2), producto('Otra', 1)] } })).toContain('Funda nueva: 2 unidades');
  });
});
