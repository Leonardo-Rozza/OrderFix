import { describe, expect, it } from 'vitest';
import { hoyIso, normalizarPeriodo, rangoDeCobros, ultimoDiaDelMes } from './periodo';

const actual = '2026-12';
const normalizar = (search: string) => {
  const params = new URLSearchParams(search);
  normalizarPeriodo(actual)(params);
  return params.toString();
};

describe('normalizarPeriodo', () => {
  it('deja el mes en curso fuera de la URL', () => {
    expect(normalizar('mes=2026-12')).toBe('');
    expect(normalizar('')).toBe('');
  });

  it('conserva un mes pasado y los parámetros ajenos', () => {
    expect(normalizar('mes=2026-11&externo=1')).toBe('mes=2026-11&externo=1');
  });

  it('un mes ilegible, futuro o anterior a 2020 vuelve al mes en curso', () => {
    expect(normalizar('mes=2027-01')).toBe('');
    expect(normalizar('mes=abc')).toBe('');
    expect(normalizar('mes=2019-12')).toBe('');
  });

  it('un rango completo manda sobre el mes', () => {
    expect(normalizar('mes=2026-11&desde=2026-11-03&hasta=2026-11-20')).toBe('desde=2026-11-03&hasta=2026-11-20');
  });

  it('un rango incompleto o con una fecha imposible se descarta', () => {
    expect(normalizar('desde=2026-11-03')).toBe('');
    expect(normalizar('desde=2026-02-30&hasta=2026-03-01&mes=2026-10')).toBe('mes=2026-10');
  });

  it('no reordena un rango invertido: lo explica quien lo consulta', () => {
    expect(normalizar('desde=2026-11-20&hasta=2026-11-03')).toBe('desde=2026-11-20&hasta=2026-11-03');
  });
});

describe('ultimoDiaDelMes', () => {
  it.each([['2026-11', '2026-11-30'], ['2026-12', '2026-12-31'], ['2028-02', '2028-02-29'], ['2026-02', '2026-02-28']])(
    '%s termina el %s',
    (mes, esperado) => expect(ultimoDiaDelMes(mes)).toBe(esperado),
  );
});

describe('hoyIso', () => {
  it('usa el calendario argentino', () => {
    expect(hoyIso(new Date('2026-12-01T02:00:00Z'))).toBe('2026-11-30');
    expect(hoyIso(new Date('2026-12-19T15:00:00Z'))).toBe('2026-12-19');
  });
});

describe('rangoDeCobros', () => {
  const hoy = '2026-12-19';

  it('un mes cerrado va del 1 al último día', () => {
    expect(rangoDeCobros({ mes: '2026-11' }, hoy)).toEqual({ desde: '2026-11-01', hasta: '2026-11-30' });
  });

  it('el mes en curso termina hoy: la caja no acepta días que no llegaron', () => {
    expect(rangoDeCobros({ mes: '2026-12' }, hoy)).toEqual({ desde: '2026-12-01', hasta: '2026-12-19' });
  });

  it('un rango se usa tal cual', () => {
    expect(rangoDeCobros({ mes: '2026-11', rango: { desde: '2026-11-03', hasta: '2026-11-20' } }, hoy))
      .toEqual({ desde: '2026-11-03', hasta: '2026-11-20' });
  });
});
