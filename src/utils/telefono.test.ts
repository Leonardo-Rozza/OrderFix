import { describe, expect, it } from 'vitest';
import { esTelefonoValido, whatsappNumber, whatsappPreview } from './telefono';

describe('esTelefonoValido', () => {
  it.each(['11 5555-0000', '+54 9 11 5555-1234', '(011) 4555 0000', '123456', ' 1155551234 '])(
    'acepta %j', (value) => expect(esTelefonoValido(value)).toBe(true),
  );

  it.each(['abc', '12345', '11 5555-000a', '1155.5555', 'tel: 1155551234', '', '++ -- ()'])(
    'rechaza %j', (value) => expect(esTelefonoValido(value)).toBe(false),
  );
});

/** Same case table as the backend's TelefonoWhatsappTest: keep both in sync. */
describe('whatsappNumber', () => {
  it.each([
    ['11 4555-0199', '5491145550199'],
    ['011 4555-0199', '5491145550199'],
    ['011 15 4555-0199', '5491145550199'],
    ['11 15 4555-0199', '5491145550199'],
    ['351 15 555-1234', '5493515551234'],
    ['0351 155551234', '5493515551234'],
    ['2954 15 123456', '5492954123456'],
    ['+54 9 11 4555-0199', '5491145550199'],
    ['+1 415 555 0100', '14155550100'],
    ['0054 9 11 4555 0199', '5491145550199'],
    ['54 9 11 4555 0199', '5491145550199'],
  ])('completa %j como %s', (input, esperado) => expect(whatsappNumber(input)).toBe(esperado));

  it.each(['4555-0199', '', '   ', 'abc', '1145550199 12', null, undefined])(
    'no puede completar %j', (input) => expect(whatsappNumber(input)).toBeNull(),
  );
});

describe('whatsappPreview', () => {
  it('muestra el número argentino con el 9 de móvil', () => {
    expect(whatsappPreview('011 15 4555-0199')).toBe('Para WhatsApp se va a usar +54 9 1145550199');
  });
  it('muestra un número internacional como +dígitos', () => {
    expect(whatsappPreview('+1 415 555 0100')).toBe('Para WhatsApp se va a usar +14155550100');
  });
  it('pide la característica si no se puede completar', () => {
    expect(whatsappPreview('4555-0199')).toBe('Agregá la característica (por ejemplo 11) para que funcione WhatsApp.');
  });
  it('no dice nada con el campo vacío', () => {
    expect(whatsappPreview('  ')).toBeNull();
    expect(whatsappPreview(undefined)).toBeNull();
  });
});
