import { describe, expect, it } from 'vitest';
import {
  direccionVariacion,
  formatPorcentaje,
  mensajeFaltaCosto,
  mensajeSinComparacion,
  mensajeVariacion,
  repuestosSinCostoTexto,
} from './mensajes';

describe('formatPorcentaje', () => {
  it('usa coma decimal y omite el decimal si es entero', () => {
    expect(formatPorcentaje(1.5)).toBe('1,5 %');
    expect(formatPorcentaje(4)).toBe('4 %');
    expect(formatPorcentaje(10.8)).toBe('10,8 %');
  });
});

describe('mensajeVariacion', () => {
  it('dice en palabras si se trabajó más, menos o igual que la inflación', () => {
    expect(mensajeVariacion(10.8, 'total')).toBe('Trabajaste un 10,8 % más que la inflación');
    expect(mensajeVariacion(-4, 'total')).toBe('Trabajaste un 4 % menos que la inflación');
    expect(mensajeVariacion(0, 'total')).toBe('Igual que la inflación');
  });

  it('usa el verbo de la ganancia', () => {
    expect(mensajeVariacion(16.3, 'ganancia')).toBe('Ganaste un 16,3 % más que la inflación');
    expect(mensajeVariacion(-2.5, 'ganancia')).toBe('Ganaste un 2,5 % menos que la inflación');
    expect(mensajeVariacion(0, 'ganancia')).toBe('Igual que la inflación');
  });
});

describe('direccionVariacion', () => {
  it('distingue sube, baja e igual', () => {
    expect(direccionVariacion(0.1)).toBe('sube');
    expect(direccionVariacion(-0.1)).toBe('baja');
    expect(direccionVariacion(0)).toBe('igual');
  });
});

describe('mensajeSinComparacion', () => {
  it('explica cada motivo con el mes en palabras', () => {
    expect(mensajeSinComparacion('MES_EN_CURSO', '2026-12'))
      .toBe('Diciembre todavía no terminó. Lo comparamos con la inflación cuando cierre el mes.');
    expect(mensajeSinComparacion('SIN_MES_ANTERIOR', '2026-11'))
      .toBe('No entregaste reparaciones en octubre, así que no hay con qué comparar.');
    expect(mensajeSinComparacion('INFLACION_PENDIENTE', '2026-11'))
      .toBe('Todavía no se publicó la inflación de noviembre. Suele salir a mediados de diciembre.');
  });
});

describe('textos de costos faltantes', () => {
  it('cuenta las reparaciones que no entran en la ganancia', () => {
    expect(mensajeFaltaCosto(3, 12)).toBe('Falta el costo en 3 de 12 reparaciones: no están en esta ganancia.');
    expect(mensajeFaltaCosto(1, 12)).toBe('Falta el costo en 1 de 12 reparaciones: no está en esta ganancia.');
  });

  it('cuenta los repuestos sin costo', () => {
    expect(repuestosSinCostoTexto(1)).toBe('1 repuesto sin costo');
    expect(repuestosSinCostoTexto(2)).toBe('2 repuestos sin costo');
  });
});
