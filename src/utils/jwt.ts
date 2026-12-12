import type { Rol, TokenClaims } from '../types';
import { serverNow } from './serverTime';

/**
 * Decodifica el payload de un JWT sin validar la firma.
 * Solo para mostrar datos (email/rol) en la UI; la seguridad la valida el backend.
 */
export const decodeToken = (token: string | null | undefined): TokenClaims | null => {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length < 2) return null;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(json) as TokenClaims;
  } catch {
    return null;
  }
};

/** True si el token expiró (campo exp en segundos), según la hora estimada del servidor. */
export const isTokenExpired = (token: string | null | undefined): boolean => {
  const claims = decodeToken(token);
  if (!claims?.exp) return false;
  return claims.exp * 1000 <= serverNow();
};

/** Normaliza los claims Spring Security sin aceptar coincidencias parciales. */
export const normalizeRole = (role: string | null | undefined): Rol | null => {
  if (!role) return null;
  const normalized = role.trim().toUpperCase().replace(/^ROLE_/, '');
  return normalized === 'ADMIN' || normalized === 'USER' ? normalized : null;
};

/** Id de sesión (`sid`): estable mientras la sesión se renueva, a diferencia del string del token. */
export const getSessionId = (token: string | null | undefined): string | null => {
  const sid = decodeToken(token)?.sid;
  return typeof sid === 'string' && sid.trim() ? sid : null;
};

/**
 * Clave de identidad de sesión para comparaciones en memoria: el `sid` cuando
 * existe (sobrevive a las renovaciones del token) y, sólo para tokens opacos
 * sin claims, el propio string. Nunca persiste ni se envía al servidor.
 */
export const sessionKey = (token: string | null | undefined): string | null =>
  token ? getSessionId(token) ?? token : null;

/** El servidor rechaza tokens sin `sid`/`auth_time`; el cliente también los descarta, y exige `iat`/`exp` numéricos para poder medir vigencia. */
export const hasSessionClaims = (token: string | null | undefined): boolean => {
  const claims = decodeToken(token);
  return getSessionId(token) !== null
    && [claims?.auth_time, claims?.iat, claims?.exp].every((value) => typeof value === 'number' && Number.isFinite(value));
};

/** Instante de vencimiento (ms) o null si el token no lo declara. */
export const tokenExpiresAt = (token: string | null | undefined): number | null => {
  const exp = decodeToken(token)?.exp;
  return typeof exp === 'number' && Number.isFinite(exp) ? exp * 1000 : null;
};

/** Instante de emisión (ms) o null si el token no lo declara. */
export const tokenIssuedAt = (token: string | null | undefined): number | null => {
  const iat = decodeToken(token)?.iat;
  return typeof iat === 'number' && Number.isFinite(iat) ? iat * 1000 : null;
};

/** Instante de login (ms): el tope absoluto de la sesión se cuenta desde acá. */
export const sessionStartedAt = (token: string | null | undefined): number | null => {
  const authTime = decodeToken(token)?.auth_time;
  return typeof authTime === 'number' && Number.isFinite(authTime) ? authTime * 1000 : null;
};
