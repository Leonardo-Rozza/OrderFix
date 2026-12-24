import { describe, expect, it } from 'vitest';
import { pagosProbables, resumenDeItems, totalDe } from './calculos';

describe('cálculos de la venta', () => {
  it('suma en centavos, sin restos', () => {
    expect(totalDe([{ cantidad: 3, precio: 0.1 }, { cantidad: 1, precio: 1234.55 }])).toBe(1234.85);
  });

  it('una línea sin precio no rompe el total', () => {
    expect(totalDe([{ cantidad: 2, precio: '' }, { cantidad: 1, precio: 500 }])).toBe(500);
  });

  it('propone los billetes con los que es probable que paguen, sin repetir ni el importe justo', () => {
    expect(pagosProbables(13_500)).toEqual([14_000, 15_000, 20_000]);
    expect(pagosProbables(20_000)).toEqual([]);
  });

  it('resume lo que se llevaron', () => {
    expect(resumenDeItems([{ nombre: 'Funda', cantidad: 2 }, { nombre: 'Cable', cantidad: 1 }])).toBe('2 Funda, Cable');
  });
});
