import { describe, expect, it } from 'vitest';
import { avisoLabel, diasDesde, esperaLabel, motivoLabel, pendientesLabel } from './avisos';

const hoy = new Date('2026-12-19T15:00:00-03:00');

describe('diasDesde', () => {
  it('counts calendar days in Argentine time', () => {
    expect(diasDesde('2026-12-16T09:00:00', hoy)).toBe(3);
    expect(diasDesde('2026-12-19T00:01:00', hoy)).toBe(0);
    expect(diasDesde('2026-12-18T23:59:00', hoy)).toBe(1);
  });

  it('uses the Argentine date even when the clock is already the next day in UTC', () => {
    const tarde = new Date('2026-12-20T01:30:00Z'); // 22:30 del 19/12 en Buenos Aires
    expect(diasDesde('2026-12-19T10:00:00', tarde)).toBe(0);
  });

  it('never goes negative and survives garbage', () => {
    expect(diasDesde('2026-12-25T10:00:00', hoy)).toBe(0);
    expect(diasDesde('nope', hoy)).toBeNull();
    expect(diasDesde(null, hoy)).toBeNull();
  });
});

describe('esperaLabel', () => {
  it.each([
    ['2026-12-19T08:00:00', 'Desde hoy'],
    ['2026-12-18T08:00:00', 'Desde ayer'],
    ['2026-12-16T08:00:00', 'Desde hace 3 días'],
  ])('%s -> %s', (desde, esperado) => {
    expect(esperaLabel(desde, hoy)).toBe(esperado);
  });
});

describe('motivoLabel', () => {
  it('says nobody told the customer yet', () => {
    expect(motivoLabel('SIN_AVISAR', null, hoy)).toBe('Todavía no le avisaste');
  });

  it('says how long ago the last notice was', () => {
    expect(motivoLabel('RECORDAR_RETIRO', '2026-12-10T10:00:00', hoy)).toBe('Le avisaste hace 9 días y no lo retiró');
    expect(motivoLabel('RECORDAR_RETIRO', '2026-12-18T10:00:00', hoy)).toBe('Le avisaste hace 1 día y no lo retiró');
  });

  it('does not invent a number without the last notice', () => {
    expect(motivoLabel('RECORDAR_RETIRO', null, hoy)).toBe('Le avisaste hace tiempo y no lo retiró');
  });
});

describe('avisoLabel', () => {
  const base = { id: 1, estado: 'COMPLETADO' as const, fecha: '2026-12-19T14:30:00' };

  it('names the channel, the moment and who did it', () => {
    expect(avisoLabel({ ...base, canal: 'WHATSAPP', usuario: 'Juan Pérez' }))
      .toBe('Avisado por WhatsApp el 19/12 a las 14:30 · Juan Pérez');
    expect(avisoLabel({ ...base, canal: 'MANUAL', usuario: 'Juan Pérez' }))
      .toBe('Avisado a mano el 19/12 a las 14:30 · Juan Pérez');
  });

  it('leaves the author out when unknown', () => {
    expect(avisoLabel({ ...base, canal: 'EMAIL', usuario: null })).toBe('Avisado por email el 19/12 a las 14:30');
  });
});

describe('pendientesLabel', () => {
  it('pluralizes', () => {
    expect(pendientesLabel(1)).toBe('1 cliente por avisar');
    expect(pendientesLabel(3)).toBe('3 clientes por avisar');
  });
});
