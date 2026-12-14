import { describe, expect, it } from 'vitest';
import { dashboardDateLabel, firstName, greetingFor } from './greeting';

const at = (h: number) => new Date(2026, 11, 13, h, 0, 0);

describe('greetingFor', () => {
  it.each([
    [0, 'Buenas noches'], [5, 'Buen día'], [11, 'Buen día'],
    [12, 'Buenas tardes'], [19, 'Buenas tardes'], [20, 'Buenas noches'], [23, 'Buenas noches'],
  ])('at %i h says %s', (hour, expected) => {
    expect(greetingFor(at(hour))).toBe(expected);
  });
});

describe('firstName', () => {
  it('takes the first word and keeps long single tokens whole', () => {
    expect(firstName('Juan Pérez')).toBe('Juan');
    expect(firstName('  ana   maría ')).toBe('ana');
    expect(firstName('administracioncentral')).toBe('administracioncentral');
    expect(firstName('')).toBe('');
  });
});

describe('dashboardDateLabel', () => {
  it('is a short es-AR date without the HOJA wording', () => {
    expect(dashboardDateLabel(at(9))).toBe('domingo 13 dic');
    expect(dashboardDateLabel(new Date(2026, 0, 5))).toBe('lunes 5 ene');
  });
});
