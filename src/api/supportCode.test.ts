import { AxiosError } from 'axios';
import { describe, expect, it } from 'vitest';
import { AccountExportError } from './accountExport';
import { WorkshopClosureError } from './services/workshopClosure.service';
import { conCodigoDeAyuda, getSupportCode } from './supportCode';
import { getErrorMessage } from '../utils/toast';

const respuesta = (status: number, code?: string, data: unknown = {}) =>
  new AxiosError('fail', 'ERR', undefined, undefined, {
    status, data, statusText: '', headers: code ? { 'x-support-code': code } : {}, config: { headers: {} } as never,
  });

describe('getSupportCode', () => {
  it('lee el código de una falla del servidor', () => {
    expect(getSupportCode(respuesta(500, 'K7QM-2XRP'))).toBe('K7QM-2XRP');
  });

  it.each([400, 402, 404, 409, 429])('no lo muestra en un %s: el mensaje ya explica qué hacer', (status) => {
    expect(getSupportCode(respuesta(status, 'K7QM-2XRP'))).toBeUndefined();
  });

  it.each([undefined, 'cualquier cosa', '<b>K7QM</b>', 'K7QM-2XRP-1'])('descarta un código que no tiene la forma esperada: %s', (code) => {
    expect(getSupportCode(respuesta(500, code))).toBeUndefined();
  });

  it('no inventa un código cuando no hubo respuesta', () => {
    expect(getSupportCode(new AxiosError('Network Error'))).toBeUndefined();
    expect(getSupportCode(null)).toBeUndefined();
  });

  it('sobrevive en los errores acotados de exportación y cierre', () => {
    expect(getSupportCode(new AccountExportError(503, undefined, undefined, 'K7QM-2XRP'))).toBe('K7QM-2XRP');
    expect(getSupportCode(new WorkshopClosureError(503, undefined, undefined, 'K7QM-2XRP'))).toBe('K7QM-2XRP');
  });
});

describe('mensajes con código', () => {
  it('agrega el código después del mensaje, con un solo punto', () => {
    expect(conCodigoDeAyuda('No se pudo guardar', respuesta(500, 'K7QM-2XRP'))).toBe('No se pudo guardar. Código de ayuda: K7QM-2XRP');
    expect(conCodigoDeAyuda('Probá de nuevo.', respuesta(500, 'K7QM-2XRP'))).toBe('Probá de nuevo. Código de ayuda: K7QM-2XRP');
    expect(conCodigoDeAyuda('Probá de nuevo.', respuesta(409, 'K7QM-2XRP'))).toBe('Probá de nuevo.');
  });

  it('getErrorMessage lo incluye solo en las fallas del servidor', () => {
    expect(getErrorMessage(respuesta(500, 'K7QM-2XRP', { message: 'Error interno' }), 'x')).toBe('Error interno. Código de ayuda: K7QM-2XRP');
    expect(getErrorMessage(respuesta(409, 'K7QM-2XRP', { code: 'VENTA_YA_ANULADA' }), 'x')).toBe('Esta venta ya estaba anulada.');
  });
});
