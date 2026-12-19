import { describe, expect, it } from 'vitest';
import { etiquetaMes, mesActual, mesAnterior, mesSiguiente, nombreMes, normalizarMes } from './mes';

describe('mesActual', () => {
  it('usa el calendario argentino y no el del navegador', () => {
    // 02:00 UTC del 1 de diciembre son las 23:00 del 30 de noviembre en Argentina.
    expect(mesActual(new Date('2026-12-01T02:00:00Z'))).toBe('2026-11');
    expect(mesActual(new Date('2026-12-19T15:00:00Z'))).toBe('2026-12');
  });
});

describe('normalizarMes', () => {
  const actual = '2026-12';

  it.each(['2026-10', '2026-12', '2020-01'])('acepta %s', (valor) => {
    expect(normalizarMes(valor, actual)).toBe(valor);
  });

  it.each([null, undefined, '', 'abc', '2026-13', '2026-00', '2026-1', '2026-10-01', '2027-01', '2019-12'])(
    'cae al mes actual con %s',
    (valor) => {
      expect(normalizarMes(valor, actual)).toBe(actual);
    },
  );
});

describe('navegación entre meses', () => {
  it('cruza el cambio de año', () => {
    expect(mesAnterior('2026-01')).toBe('2025-12');
    expect(mesSiguiente('2025-12')).toBe('2026-01');
    expect(mesAnterior('2026-11')).toBe('2026-10');
    expect(mesSiguiente('2026-11')).toBe('2026-12');
  });
});

describe('nombres', () => {
  it('escribe el mes en español', () => {
    expect(nombreMes('2026-11')).toBe('noviembre');
    expect(etiquetaMes('2026-11')).toBe('Noviembre 2026');
    expect(etiquetaMes('2026-01')).toBe('Enero 2026');
  });
});
