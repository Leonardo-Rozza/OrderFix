import { describe, expect, it } from 'vitest';
import { esTelefonoValido } from './telefono';

describe('esTelefonoValido', () => {
  it.each(['11 5555-0000', '+54 9 11 5555-1234', '(011) 4555 0000', '123456', ' 1155551234 '])(
    'acepta %j', (value) => expect(esTelefonoValido(value)).toBe(true),
  );

  it.each(['abc', '12345', '11 5555-000a', '1155.5555', 'tel: 1155551234', '', '++ -- ()'])(
    'rechaza %j', (value) => expect(esTelefonoValido(value)).toBe(false),
  );
});
