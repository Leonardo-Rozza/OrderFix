import { describe, expect, it } from 'vitest';
import { exportPeriodOptions, exportPeriodLabel, fallbackExcelFilename } from './exportPeriod';

describe('exportPeriodOptions', () => {
  it('names the current and previous month in Argentine time', () => {
    const options = exportPeriodOptions(new Date('2026-12-18T15:00:00Z'));
    expect(options.map((option) => option.value)).toEqual(['MES_ACTUAL', 'MES_ANTERIOR', 'TODO']);
    expect(options.map((option) => option.label)).toEqual([
      'Este mes (diciembre 2026)', 'Mes anterior (noviembre 2026)', 'Todo el historial',
    ]);
  });
  it('uses the Argentine calendar at the month boundary (UTC is already next month)', () => {
    const options = exportPeriodOptions(new Date('2027-01-01T01:30:00Z'));
    expect(options[0].label).toBe('Este mes (diciembre 2026)');
    expect(options[1].label).toBe('Mes anterior (noviembre 2026)');
  });
  it('wraps the previous month across the year', () => {
    const options = exportPeriodOptions(new Date('2027-01-10T12:00:00Z'));
    expect(options[0].label).toBe('Este mes (enero 2027)');
    expect(options[1].label).toBe('Mes anterior (diciembre 2026)');
  });
  it('gives a short label for the confirmation title', () => {
    const now = new Date('2026-12-18T15:00:00Z');
    expect(exportPeriodLabel('MES_ANTERIOR', now)).toBe('noviembre 2026');
    expect(exportPeriodLabel('TODO', now)).toBe('todo el historial');
  });
});

describe('fallbackExcelFilename', () => {
  const now = new Date('2026-12-18T15:00:00Z');
  it('follows the backend naming', () => {
    expect(fallbackExcelFilename('MES_ACTUAL', now)).toBe('ordenfix-export-2026-12.xlsx');
    expect(fallbackExcelFilename('MES_ANTERIOR', now)).toBe('ordenfix-export-2026-11.xlsx');
    expect(fallbackExcelFilename('TODO', now)).toBe('ordenfix-export-historial-2026-12-18.xlsx');
  });
});
