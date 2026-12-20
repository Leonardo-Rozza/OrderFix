import { describe, expect, it } from 'vitest';
import { fechaDeHoy, titularDelTaller } from './titular';

const taller = { total: 20, activas: 9, atrasadas: 0, listos: 0 };

describe('titularDelTaller', () => {
  it('puts overdue repairs first, as urgent', () => {
    expect(titularDelTaller({ ...taller, atrasadas: 2, listos: 3 })).toEqual({
      principal: '9 equipos en el taller', detalle: { texto: '2 atrasados', urgente: true },
    });
  });

  it('falls back to what is ready to be picked up, then to "Todo al día"', () => {
    expect(titularDelTaller({ ...taller, listos: 3 }).detalle).toEqual({ texto: '3 para retirar', urgente: false });
    expect(titularDelTaller(taller).detalle).toEqual({ texto: 'Todo al día', urgente: false });
  });

  it('uses the singular', () => {
    expect(titularDelTaller({ ...taller, activas: 1, atrasadas: 1 })).toEqual({
      principal: '1 equipo en el taller', detalle: { texto: '1 atrasado', urgente: true },
    });
  });

  it('tells an empty workshop from one that never had a repair', () => {
    expect(titularDelTaller({ ...taller, activas: 0 })).toEqual({ principal: 'No hay equipos en el taller' });
    expect(titularDelTaller({ total: 0, activas: 0, atrasadas: 0, listos: 0 })).toEqual({ principal: 'Todavía no entró ningún equipo' });
  });
});

it('writes the date in words', () => {
  expect(fechaDeHoy(new Date(2026, 11, 20))).toBe('Domingo 20 de diciembre');
  expect(fechaDeHoy(new Date(2026, 8, 2))).toBe('Miércoles 2 de septiembre');
});
