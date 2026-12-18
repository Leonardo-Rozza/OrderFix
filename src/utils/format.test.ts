import { describe, it, expect } from 'vitest';
import { formatMoney, formatDate, formatDateLong, formatDateTime, formatDateTimeLong, iniciales, whatsappLink } from './format';

describe('formatMoney', () => {
  it('formatea ARS sin decimales', () => {
    expect(formatMoney(48000)).toContain('48.000');
    expect(formatMoney(48000)).toContain('$');
  });
  it('devuelve em dash para null/undefined', () => {
    expect(formatMoney(null)).toBe('—');
    expect(formatMoney(undefined)).toBe('—');
  });
  it('muestra los centavos sólo cuando el monto los tiene', () => {
    expect(formatMoney(1234.5)).toMatch(/1\.234,50$/);
    expect(formatMoney(1234.56)).toMatch(/1\.234,56$/);
    expect(formatMoney(0.5)).toMatch(/0,50$/);
  });
  it('un monto entero sigue sin decimales', () => {
    expect(formatMoney(1234)).toMatch(/1\.234$/);
    expect(formatMoney(1234.0)).not.toContain(',');
  });
  it('formatea 0 como monto válido', () => {
    expect(formatMoney(0)).toContain('0');
    expect(formatMoney(0)).not.toBe('—');
  });
});

describe('formatDate', () => {
  it('formatea YYYY-MM-DD a fecha legible es-AR', () => {
    const out = formatDate('2026-06-16');
    expect(out).toMatch(/2026/);
    expect(out).toMatch(/jun/i);
  });
  it('devuelve em dash si no hay fecha', () => {
    expect(formatDate(null)).toBe('—');
    expect(formatDate(undefined)).toBe('—');
  });
  it('devuelve el valor original si no es parseable', () => {
    expect(formatDate('no-es-fecha')).toBe('no-es-fecha');
  });
});

describe('formatDateTime', () => {
  it('conserva fecha y hora para una auditoría', () => {
    const out = formatDateTime('2026-06-16T14:30:00');
    expect(out).toMatch(/2026/);
    expect(out).toMatch(/jun/i);
    expect(out).toMatch(/14:30/);
  });

  it('mantiene los fallbacks de fecha', () => {
    expect(formatDateTime(null)).toBe('—');
    expect(formatDateTime('no-es-fecha')).toBe('no-es-fecha');
  });
});

describe('iniciales', () => {
  it('toma la primera letra de nombre y apellido en mayúscula', () => {
    expect(iniciales('Pedro', 'Gomez')).toBe('PG');
  });
  it('funciona con solo nombre', () => {
    expect(iniciales('ana')).toBe('A');
  });
  it('devuelve em dash si no hay datos', () => {
    expect(iniciales(null, null)).toBe('—');
  });
});

describe('whatsappLink', () => {
  it('arma el link wa.me dejando solo dígitos y codificando el mensaje', () => {
    const link = whatsappLink('+54 9 11 5555-1234', 'Hola Juan');
    expect(link).toBe('https://wa.me/5491155551234?text=Hola%20Juan');
  });
  it('completa un número local argentino para WhatsApp', () => {
    expect(whatsappLink('011 15 4555-0199', 'Hola')).toBe('https://wa.me/5491145550199?text=Hola');
  });
  it('si no se puede completar usa los dígitos tal cual', () => {
    expect(whatsappLink('4555-0199', 'Hola')).toBe('https://wa.me/45550199?text=Hola');
  });
  it('tolera teléfono nulo', () => {
    expect(whatsappLink(null, 'Hola')).toBe('https://wa.me/?text=Hola');
  });
});

describe('formatDateLong', () => {
  it('escribe el mes completo: "11 de diciembre de 2026"', () => {
    expect(formatDateLong('2026-12-11T12:00:00')).toBe('11 de diciembre de 2026');
  });
  it('acepta YYYY-MM-DD sin correrse de día', () => {
    expect(formatDateLong('2026-06-16')).toBe('16 de junio de 2026');
  });
  it('devuelve em dash si falta y el original si no se puede leer', () => {
    expect(formatDateLong(null)).toBe('—');
    expect(formatDateLong('no-es-fecha')).toBe('no-es-fecha');
  });
});

describe('formatDateTimeLong', () => {
  it('suma la hora a la fecha larga', () => {
    const out = formatDateTimeLong('2026-12-11T12:30:00');
    expect(out).toMatch(/^11 de diciembre de 2026/);
    expect(out).toMatch(/12:30/);
  });
  it('devuelve em dash si falta y el original si no se puede leer', () => {
    expect(formatDateTimeLong(undefined)).toBe('—');
    expect(formatDateTimeLong('no-es-fecha')).toBe('no-es-fecha');
  });
});
