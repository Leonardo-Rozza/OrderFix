import { getHttpStatus, headerValue } from '../utils/retryAfter';

/** Sin letras ni números que se confundan al dictarlo: lo arma siempre el servidor. */
const FORMATO = /^[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/;

export const esSupportCode = (value: unknown): value is string => typeof value === 'string' && FORMATO.test(value);

/**
 * Código con el que se busca una falla en los registros del servidor.
 * Solo en los 5xx: en un 4xx el mensaje ya dice qué corregir y el código sobraría.
 */
export const getSupportCode = (error: unknown): string | undefined => {
  if ((getHttpStatus(error) ?? 0) < 500) return undefined;
  const value = headerValue((error as { response?: { headers?: unknown } }).response?.headers, 'x-support-code');
  return esSupportCode(value) ? value : undefined;
};

export const ETIQUETA_CODIGO = 'Código de ayuda:';

export const conCodigoDeAyuda = (mensaje: string, error: unknown): string => {
  const codigo = getSupportCode(error);
  if (!codigo) return mensaje;
  return `${mensaje}${/[.!?…]$/.test(mensaje) ? '' : '.'} ${ETIQUETA_CODIGO} ${codigo}`;
};
