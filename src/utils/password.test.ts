import { describe, expect, it } from 'vitest';
import { MAX_PASSWORD_BYTES, MENSAJE_PASSWORD_LARGA, passwordBytes, passwordFitsBytes } from './password';

describe('password byte limit', () => {
  it('counts UTF-8 bytes, not characters', () => {
    expect(passwordBytes('abc')).toBe(3);
    expect(passwordBytes('ñ')).toBe(2);
    expect(passwordBytes('😀')).toBe(4);
  });

  it('accepts exactly 72 bytes and rejects 73', () => {
    expect(MAX_PASSWORD_BYTES).toBe(72);
    expect(passwordFitsBytes('a'.repeat(72))).toBe(true);
    expect(passwordFitsBytes('a'.repeat(73))).toBe(false);
  });

  it('rejects a password with 40 two-byte characters (80 bytes) although it has fewer than 72 characters', () => {
    expect(passwordFitsBytes('ñ'.repeat(40))).toBe(false);
  });

  it('has the user-facing message', () => {
    expect(MENSAJE_PASSWORD_LARGA).toBe('Usá hasta 72 caracteres sin acentos ni emojis.');
  });
});
