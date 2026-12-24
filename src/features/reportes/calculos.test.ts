import { describe, expect, it } from 'vitest';
import {
  agruparDias, cambioEnPalabras, comparacionDe, diasCompletos, escala, mejorDia, ordenarProductos, porCategoria, porDiaDeSemana,
} from './calculos';
import type { ProductoReporte } from './types';

const producto = (nombre: string, datos: Partial<ProductoReporte> = {}): ProductoReporte => ({
  articuloId: 1, nombre, categoria: null, stock: 5, unidades: 0, vendido: 0, ganancia: null, unidadesSinCosto: 0, enReparaciones: 0, ...datos,
});
const dia = (fecha: string, vendido: number, unidades = 1) => ({ fecha, vendido, unidades });

describe('cambioEnPalabras', () => {
  it('es el cambio en porcentaje, y sin nada antes no se puede calcular', () => {
    expect(cambioEnPalabras(150, 100)).toBe('+50 %');
    expect(cambioEnPalabras(50, 200)).toBe('-75 %');
    expect(cambioEnPalabras(10, 0)).toBeNull();
    expect(cambioEnPalabras(null, 100)).toBeNull();
    // De perder a ganar no hay un porcentaje que se entienda.
    expect(cambioEnPalabras(100, -50)).toBeNull();
  });

  it('dice «Igual» solo cuando es igual', () => {
    expect(cambioEnPalabras(100, 100)).toBe('Igual');
    expect(cambioEnPalabras(100_300, 100_000)).toBe('Casi igual');
    expect(cambioEnPalabras(99_700, 100_000)).toBe('Casi igual');
  });
});

describe('comparacionDe', () => {
  const totales = (ventas: number) => ({ ventas, unidades: ventas, vendido: ventas * 1000, ganancia: null, unidadesSinCosto: 0 });
  const comparar = (ahora: number, antes: number, completo = true) =>
    comparacionDe({ totales: totales(ahora), anterior: { desde: '2026-11-01', hasta: '2026-11-24', completo, totales: totales(antes) } });

  it('no compara con días en los que el taller todavía no registraba ventas', () => {
    expect(comparar(50, 40, false)).toBe('SIN_HISTORIA');
    expect(comparar(50, 0)).toBe('SIN_VENTAS');
  });

  it('el porcentaje necesita diez ventas en los dos períodos', () => {
    expect(comparar(10, 10)).toBe('PORCENTAJE');
    expect(comparar(9, 40)).toBe('POCAS');
    expect(comparar(40, 9)).toBe('POCAS');
  });
});

describe('diasCompletos', () => {
  const de = (datos: Partial<Parameters<typeof diasCompletos>[0]>) =>
    diasCompletos({ desde: '2026-12-01', hasta: '2026-12-24', enCurso: true, ventasDesde: '2026-01-01', ...datos });

  it('deja afuera el día de hoy y los de antes de la primera venta', () => {
    expect(de({})).toEqual({ desde: '2026-12-01', hasta: '2026-12-23' });
    expect(de({ enCurso: false })).toEqual({ desde: '2026-12-01', hasta: '2026-12-24' });
    expect(de({ ventasDesde: '2026-12-10' })).toEqual({ desde: '2026-12-10', hasta: '2026-12-23' });
    expect(de({ ventasDesde: '2026-12-24' })).toBeNull();
    expect(de({ ventasDesde: null })).toBeNull();
  });
});

describe('agruparDias', () => {
  it('hasta un mes va día por día, con los días sin ventas en cero', () => {
    const { paso, puntos } = agruparDias([dia('2026-12-02', 500, 2)], '2026-12-01', '2026-12-03');
    expect(paso).toBe('dia');
    expect(puntos.map((p) => [p.desde, p.vendido, p.unidades])).toEqual([['2026-12-01', 0, 0], ['2026-12-02', 500, 2], ['2026-12-03', 0, 0]]);
  });

  it('en períodos medianos junta semanas de lunes a domingo, sin salirse del período', () => {
    // El 1 de octubre de 2026 es jueves.
    const { paso, puntos } = agruparDias([dia('2026-10-04', 100), dia('2026-10-05', 200), dia('2026-10-11', 300)], '2026-10-01', '2026-11-30');
    expect(paso).toBe('semana');
    expect(puntos[0]).toMatchObject({ desde: '2026-10-01', hasta: '2026-10-04', vendido: 100 });
    expect(puntos[1]).toMatchObject({ desde: '2026-10-05', hasta: '2026-10-11', vendido: 500, unidades: 2 });
    expect(puntos.at(-1)).toMatchObject({ desde: '2026-11-30', hasta: '2026-11-30' });
  });

  it('en períodos largos junta meses', () => {
    const { paso, puntos } = agruparDias([dia('2026-02-28', 100)], '2026-01-15', '2026-12-24');
    expect(paso).toBe('mes');
    expect(puntos).toHaveLength(12);
    expect(puntos[0]).toMatchObject({ desde: '2026-01-15', hasta: '2026-01-31' });
    expect(puntos[1]).toMatchObject({ desde: '2026-02-01', hasta: '2026-02-28', vendido: 100 });
    expect(puntos[11]).toMatchObject({ desde: '2026-12-01', hasta: '2026-12-24' });
  });
});

describe('porDiaDeSemana', () => {
  it('es un promedio: un período con cinco lunes no hace ganar al lunes', () => {
    // Del lunes 30/11 al lunes 21/12: cuatro lunes y tres de cada uno de los demás.
    const semana = porDiaDeSemana([dia('2026-11-30', 300), dia('2026-12-07', 300), dia('2026-12-14', 300), dia('2026-12-21', 300), dia('2026-12-01', 1200)], '2026-11-30', '2026-12-21');
    expect(semana?.map((d) => d.nombre)).toEqual(['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']);
    expect(semana?.[0].vendido).toBe(300);
    expect(semana?.[1].vendido).toBe(400);
  });

  it('las ventas de fuera de esos días no entran', () => {
    // La del martes 22 es de hoy: no suma, y tampoco agrega un martes al promedio.
    const semana = porDiaDeSemana([dia('2026-12-01', 900), dia('2026-12-22', 9000)], '2026-12-01', '2026-12-21');
    expect(semana?.[1].vendido).toBe(300);
  });

  it('con menos de tres semanas no dice nada', () => {
    expect(porDiaDeSemana([dia('2026-12-01', 100)], '2026-12-01', '2026-12-20')).toBeNull();
  });
});

it('mejorDia es el de mayor importe; si empatan, el de más unidades', () => {
  expect(mejorDia([dia('2026-12-01', 500, 1), dia('2026-12-02', 500, 3), dia('2026-12-03', 100, 9)])?.fecha).toBe('2026-12-02');
  expect(mejorDia([])).toBeNull();
});

it('porCategoria suma y deja aparte los sin categoría y los sueltos', () => {
  const filas = porCategoria([
    producto('Funda A', { categoria: 'Fundas', vendido: 100, unidades: 1 }),
    producto('Funda B', { categoria: 'Fundas', vendido: 200, unidades: 2 }),
    producto('Cable', { vendido: 900, unidades: 9 }),
    producto('Pin', { articuloId: null, vendido: 50, unidades: 1 }),
    producto('Módulo', { categoria: 'Pantallas', enReparaciones: 4 }),
  ], 'vendido');
  expect(filas.map((f) => [f.nombre, f.vendido, f.unidades, f.tipo])).toEqual([
    ['Sin categoría', 900, 9, 'sin'], ['Fundas', 300, 3, 'categoria'], ['Artículos sueltos', 50, 1, 'sueltos'],
  ]);
});

describe('ordenarProductos', () => {
  const productos = [
    producto('A', { unidades: 5, vendido: 100, ganancia: 50 }),
    producto('B', { unidades: 1, vendido: 900, ganancia: null, unidadesSinCosto: 1 }),
    producto('C', { unidades: 3, vendido: 300, ganancia: -20 }),
    producto('D', { enReparaciones: 7 }),
  ];
  const nombres = (...args: [Parameters<typeof ordenarProductos>[1], boolean]) => ordenarProductos(productos, ...args).map((p) => p.nombre);

  it('ordena por lo que se elige, y solo con los que tienen algo que mostrar', () => {
    expect(nombres('unidades', true)).toEqual(['A', 'C', 'B']);
    expect(nombres('vendido', true)).toEqual(['B', 'C', 'A']);
    expect(nombres('enReparaciones', true)).toEqual(['D']);
  });

  it('menos vendidos da vuelta el orden', () => {
    expect(nombres('unidades', false)).toEqual(['B', 'C', 'A']);
  });

  it('por ganancia, los que no tienen costo en todas sus ventas no entran', () => {
    expect(nombres('ganancia', true)).toEqual(['A', 'C']);
    const aMedias = [...productos, producto('E', { unidades: 9, vendido: 900, ganancia: 800, unidadesSinCosto: 1 })];
    expect(ordenarProductos(aMedias, 'ganancia', true).map((p) => p.nombre)).toEqual(['A', 'C']);
  });
});

it('escala termina en un número redondo y no parte unidades al medio', () => {
  expect(escala(87_000)).toEqual([0, 50_000, 100_000]);
  expect(escala(204_000)).toEqual([0, 150_000, 300_000]);
  expect(escala(3)).toEqual([0, 2, 4]);
  expect(escala(23)).toEqual([0, 15, 30]);
  expect(escala(1)).toEqual([0, 1]);
  expect(escala(0)).toEqual([0, 1]);
});
