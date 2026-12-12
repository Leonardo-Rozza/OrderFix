import { describe, it, expect } from 'vitest';
import {
  decodeToken, getSessionId, hasSessionClaims, isTokenExpired, normalizeRole, sessionKey, sessionStartedAt,
  tokenExpiresAt, tokenIssuedAt,
} from './jwt';

// Arma un JWT de mentira (header.payload.signature) con el payload dado.
const b64url = (obj: object) =>
  btoa(JSON.stringify(obj)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
const makeToken = (payload: object) => `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url(payload)}.firma`;

describe('decodeToken', () => {
  it('decodifica el payload de un JWT válido', () => {
    const token = makeToken({ sub: 'admin@mvgr.com', role: 'ROLE_ADMIN', exp: 1782063282 });
    const claims = decodeToken(token);
    expect(claims?.sub).toBe('admin@mvgr.com');
    expect(claims?.role).toBe('ROLE_ADMIN');
  });

  it('devuelve null ante token nulo o malformado', () => {
    expect(decodeToken(null)).toBeNull();
    expect(decodeToken('no-es-jwt')).toBeNull();
  });
});

describe('isTokenExpired', () => {
  it('true si exp está en el pasado', () => {
    const token = makeToken({ sub: 'x', exp: Math.floor(Date.now() / 1000) - 60 });
    expect(isTokenExpired(token)).toBe(true);
  });

  it('false si exp está en el futuro', () => {
    const token = makeToken({ sub: 'x', exp: Math.floor(Date.now() / 1000) + 3600 });
    expect(isTokenExpired(token)).toBe(false);
  });

  it('false si el token no trae exp', () => {
    const token = makeToken({ sub: 'x' });
    expect(isTokenExpired(token)).toBe(false);
  });
});

describe('normalizeRole', () => {
  it('normaliza claims Spring Security y roles planos', () => {
    expect(normalizeRole('ROLE_ADMIN')).toBe('ADMIN');
    expect(normalizeRole('user')).toBe('USER');
  });

  it('rechaza coincidencias parciales y roles desconocidos', () => {
    expect(normalizeRole('ROLE_NOT_ADMIN')).toBeNull();
    expect(normalizeRole('SUPERUSER')).toBeNull();
  });
});

describe('claims de sesión deslizante', () => {
  const full = makeToken({ sid: 'abc-123', auth_time: 1_700_000_000, iat: 1_700_000_100, exp: 1_700_001_900 });

  it('lee sid, vencimiento, emisión y login en milisegundos', () => {
    expect(getSessionId(full)).toBe('abc-123');
    expect(tokenExpiresAt(full)).toBe(1_700_001_900_000);
    expect(tokenIssuedAt(full)).toBe(1_700_000_100_000);
    expect(sessionStartedAt(full)).toBe(1_700_000_000_000);
  });

  it('devuelve null cuando el claim falta o es inválido', () => {
    const bare = makeToken({ sub: 'x', sid: '  ', exp: 'mañana' });
    expect(getSessionId(bare)).toBeNull();
    expect(tokenExpiresAt(bare)).toBeNull();
    expect(tokenIssuedAt(bare)).toBeNull();
    expect(sessionStartedAt(bare)).toBeNull();
    expect(getSessionId(null)).toBeNull();
  });

  it('exige sid y auth_time juntos', () => {
    expect(hasSessionClaims(full)).toBe(true);
    expect(hasSessionClaims(makeToken({ sid: 'a' }))).toBe(false);
    expect(hasSessionClaims(makeToken({ auth_time: 1 }))).toBe(false);
    expect(hasSessionClaims(makeToken({ sid: 'a', auth_time: 1, exp: 2 }))).toBe(false); // sin iat
    expect(hasSessionClaims(makeToken({ sid: 'a', auth_time: 1, iat: 1 }))).toBe(false); // sin exp
    expect(hasSessionClaims('opaco')).toBe(false);
  });

  it('la clave de sesión sobrevive a una renovación y distingue sesiones', () => {
    const renewed = makeToken({ sid: 'abc-123', auth_time: 1_700_000_000, iat: 1_700_000_900, exp: 1_700_002_700 });
    const other = makeToken({ sid: 'otra', auth_time: 1_700_000_000, exp: 1_700_001_900 });
    expect(full).not.toBe(renewed);
    expect(sessionKey(full)).toBe(sessionKey(renewed));
    expect(sessionKey(full)).not.toBe(sessionKey(other));
    expect(sessionKey('opaco')).toBe('opaco');
    expect(sessionKey(null)).toBeNull();
  });
});
