import { describe, expect, it } from 'vitest';
import { buildFeatures, getStatus, quotaWarning, trialLine } from './planStatus';
import type { Suscripcion } from '../types';

const base: Suscripcion = {
  plan: 'FREE', estado: 'TRIAL', fechaInicio: '2026-12-10', fechaFinTrial: '2026-12-24', proximoCobro: null,
  reparacionesEsteMes: 0, limiteReparacionesMes: null,
  funciones: { inventario: true, cobros: true, empleadosMultiples: true },
  diasRestantesPrueba: 7, soloLectura: false,
};
const free: Suscripcion = {
  ...base, estado: 'ACTIVA', limiteReparacionesMes: 25, reparacionesEsteMes: 10, diasRestantesPrueba: null, soloLectura: true,
  funciones: { inventario: false, cobros: false, empleadosMultiples: false },
};

describe('trialLine', () => {
  it('shows days left and the end date', () => {
    expect(trialLine(base)).toBe('Te quedan 7 días de prueba PRO · termina el 24/12');
  });
  it('uses the singular for the last full day', () => {
    expect(trialLine({ ...base, diasRestantesPrueba: 1 })).toBe('Te queda 1 día de prueba PRO · termina el 24/12');
  });
  it('says today is the last day', () => {
    expect(trialLine({ ...base, diasRestantesPrueba: 0 })).toBe('Hoy es el último día de tu prueba PRO');
  });
  it('falls back to the end date when the server sends no days', () => {
    expect(trialLine({ ...base, diasRestantesPrueba: undefined })).toBe('Tu prueba PRO termina el 24/12');
  });
  it('is null outside the trial', () => {
    expect(trialLine(free)).toBeNull();
  });
});

describe('getStatus', () => {
  it('names the trial with days and what happens at the end', () => {
    const status = getStatus(base);
    expect(status.title).toBe('Prueba PRO activa');
    expect(status.detail).toContain('Te quedan 7 días de prueba PRO · termina el 24/12');
    expect(status.detail).toContain('Al terminar la prueba pasás al plan gratis: 25 reparaciones por mes, inventario y cobros en solo lectura, solo entra el titular.');
  });
  it('free plan status says only the state and the read-only consequence', () => {
    const status = getStatus({ ...free, reparacionesEsteMes: 13 });
    expect(status.detail).toBe('Inventario y cobros quedan en solo lectura.');
  });
  it('free column ignores the current entitlements during the trial', () => {
    const rows = buildFeatures(base);
    expect(rows.find((row) => row.label === 'Reparaciones por mes')?.free).toBe('25 por mes');
    expect(rows.find((row) => row.label.startsWith('Inventario'))?.free).toBe('Solo lectura');
    expect(rows.find((row) => row.label.startsWith('Cobros'))?.free).toBe('Solo lectura');
    expect(rows.find((row) => row.label === 'Empleados')?.free).toBe('1');
  });
  it('uses plan gratis wording and never mixes English', () => {
    expect(getStatus(free).title).toBe('Plan gratis activo');
    const vencido = getStatus({ ...free, plan: 'PRO', estado: 'VENCIDA' });
    expect(vencido.title).toBe('Plan PRO vencido');
    expect(JSON.stringify([getStatus(free), vencido])).not.toMatch(/FREE/);
  });
});

describe('buildFeatures', () => {
  it('shows read-only inventory and cobros on the free plan', () => {
    const rows = buildFeatures(free);
    expect(rows.find((row) => row.label.startsWith('Inventario'))?.free).toBe('Solo lectura');
    expect(rows.find((row) => row.label.startsWith('Cobros'))?.free).toBe('Solo lectura');
  });
});

describe('quotaWarning', () => {
  it('stays silent above five remaining', () => {
    expect(quotaWarning({ ...free, reparacionesEsteMes: 19 })).toBeNull();
  });
  it('warns with the remaining count at five or fewer', () => {
    expect(quotaWarning({ ...free, reparacionesEsteMes: 20 })).toEqual({ restantes: 5, agotada: false });
    expect(quotaWarning({ ...free, reparacionesEsteMes: 24 })).toEqual({ restantes: 1, agotada: false });
  });
  it('marks the quota exhausted at zero', () => {
    expect(quotaWarning({ ...free, reparacionesEsteMes: 25 })).toEqual({ restantes: 0, agotada: true });
    expect(quotaWarning({ ...free, reparacionesEsteMes: 30 })).toEqual({ restantes: 0, agotada: true });
  });
  it('does not apply to unlimited plans', () => {
    expect(quotaWarning(base)).toBeNull();
    expect(quotaWarning(undefined)).toBeNull();
  });
});

describe('courtesy PRO', () => {
  const courtesy: Suscripcion = {
    ...base, plan: 'PRO', estado: 'ACTIVA', diasRestantesPrueba: null, fechaFinTrial: null, soloLectura: false,
    cortesiaProHasta: '2027-06-30',
  };
  it('names the courtesy with its end date instead of a paid PRO', () => {
    const status = getStatus(courtesy);
    expect(status.title).toBe('PRO de cortesía hasta 30/06/2027');
    expect(status.detail).toContain('Reparaciones ilimitadas');
  });
  it('keeps the regular PRO status when there is no courtesy', () => {
    expect(getStatus({ ...courtesy, cortesiaProHasta: null }).title).toBe('Plan PRO activo');
  });
});
