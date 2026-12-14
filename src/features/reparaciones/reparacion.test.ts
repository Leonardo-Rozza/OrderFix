import { describe, expect, it } from 'vitest';
import { esEditable, esEliminable, precioVisible, saldoAlEntregar, transicionesDe } from './reparacion';
import type { Reparacion } from './types';

const base: Reparacion = {
  id: 1,
  equipoId: 2,
  descripcionProblema: 'No enciende',
  estado: 'COMPLETADO',
  precioEstimado: 30000,
  precioFinal: null,
  fechaIngreso: '2026-08-20',
  fechaEstimadaEntrega: null,
  fechaEntrega: null,
};

describe('transicionesDe', () => {
  it('prefiere lo que informa el backend', () => {
    expect(transicionesDe({ ...base, transicionesPermitidas: ['EN_PROCESO'] })).toEqual(['EN_PROCESO']);
    expect(transicionesDe({ ...base, estado: 'ENTREGADO', transicionesPermitidas: [] })).toEqual([]);
  });

  it('sin el campo usa el mapa local, que incluye las transiciones nuevas', () => {
    expect(transicionesDe(base)).toEqual(['EN_PROCESO', 'ENTREGADO', 'ABANDONADO']);
    expect(transicionesDe({ ...base, estado: 'EN_PROCESO' })).toContain('LISTO_SIN_REPARAR');
  });
});

describe('esEditable / esEliminable', () => {
  it('lee lo que informa el backend', () => {
    expect(esEditable({ estado: 'ENTREGADO', editable: false })).toBe(false);
    expect(esEditable({ estado: 'INGRESADO', editable: true })).toBe(true);
    expect(esEliminable({ eliminable: true })).toBe(true);
    expect(esEliminable({ eliminable: false })).toBe(false);
  });

  it('sin el campo, las órdenes cerradas no se editan y nada se elimina por las dudas', () => {
    expect(esEditable({ estado: 'CANCELADO' })).toBe(false);
    expect(esEditable({ estado: 'EN_PROCESO' })).toBe(true);
    expect(esEliminable({})).toBe(false);
  });
});

describe('saldoAlEntregar', () => {
  it('suma mano de obra y repuestos y descarta lo cobrado', () => {
    expect(saldoAlEntregar({ ...base, totalRepuestos: 5000, cobrado: 10000 }, 40000)).toBe(35000);
  });

  it('usa el precio final de la orden, luego el estimado, y nunca es negativo', () => {
    expect(saldoAlEntregar({ ...base, precioFinal: 20000, cobrado: 0 }, undefined)).toBe(20000);
    expect(saldoAlEntregar({ ...base, cobrado: 0 }, undefined)).toBe(30000);
    expect(saldoAlEntregar({ ...base, precioFinal: 1000, cobrado: 9000 }, undefined)).toBe(0);
  });
});

describe('precioVisible', () => {
  const sinPrecio = { total: 0, precioFinal: null, precioEstimado: null };

  it('devuelve el total de la API cuando hay precio o repuestos', () => {
    expect(precioVisible({ ...sinPrecio, total: 60000, precioEstimado: 50000 })).toBe(60000);
  });

  it('devuelve null cuando no hay ningún precio (total 0 o ausente)', () => {
    expect(precioVisible(sinPrecio)).toBeNull();
    expect(precioVisible({ ...sinPrecio, total: null })).toBeNull();
    expect(precioVisible({ ...sinPrecio, total: undefined })).toBeNull();
  });

  it('conserva un precio final real de $0 (garantía o trabajo sin cargo)', () => {
    expect(precioVisible({ ...sinPrecio, precioFinal: 0 })).toBe(0);
  });

  it('cae al precio final y al estimado si no hay total', () => {
    expect(precioVisible({ total: null, precioFinal: 8000, precioEstimado: 5000 })).toBe(8000);
    expect(precioVisible({ total: 0, precioFinal: null, precioEstimado: 5000 })).toBe(5000);
  });
});
