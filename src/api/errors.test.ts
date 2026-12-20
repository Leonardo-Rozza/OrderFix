import { AxiosError } from 'axios';
import { describe, expect, it } from 'vitest';
import { getCamposInvalidos, mensajeDeCodigo } from './errors';
import { getErrorMessage } from '../utils/toast';

const apiError = (status: number, data: unknown) =>
  new AxiosError('fail', 'ERR_BAD_REQUEST', undefined, undefined, {
    status, data, statusText: '', headers: {}, config: { headers: {} } as never,
  });

describe('mensajeDeCodigo', () => {
  it.each([
    ['REPARACION_CERRADA', /no se editan/],
    ['PRECIO_FINAL_REQUERIDO', /\$0/],
    ['PRECIO_FINAL_REQUERIDO', /entregar, cancelar o abandonar.*precio final o el cargo por revisión/s],
    ['REPARACION_NO_ELIMINABLE', /cancelala/],
    ['ESTADO_INICIAL_INVALIDO', /Ingresado, En diagnóstico o En proceso/],
    ['TRANSICION_INVALIDA', /cambio de estado/],
    ['VALOR_DEMASIADO_LARGO', /demasiado largo/],
    ['DATO_DUPLICADO', /Ya existe/],
    ['DATOS_INVALIDOS', /no es válido/],
    ['VALIDACION_FALLIDA', /campos marcados/],
    ['LIMITE_PLAN_ALCANZADO', /límite/],
    ['SUSCRIPCION_NO_VIGENTE', /suscripción/],
    ['PLAN_SIN_SUSCRIPCION', /suscripción/],
    ['CLIENTE_CON_EQUIPOS', /equipos/],
    ['EQUIPO_CON_REPARACIONES', /reparaciones/],
    ['CLIENTE_TELEFONO_DUPLICADO', /mismo teléfono|ese teléfono.*escrito distinto.*Buscalo en Clientes/s],
    ['CLIENTE_EMAIL_DUPLICADO', /Ya hay un cliente con ese email/],
    ['ORDEN_INVALIDO', /orden/i],
    ['REPARACION_NO_ENCONTRADO', /No encontramos/],
    ['CLIENTE_NO_ENCONTRADO', /No encontramos/],
    ['ARTICULO_ARCHIVADO', /archivado.*Reactivalo/s],
    ['STOCK_INSUFICIENTE', /stock/i],
    ['REPUESTO_SIN_DEVOLVER_INVALIDO', /repuestos/i],
    ['RANGO_INVALIDO', /fechas no son válidas.*no sea posterior/],
    ['RANGO_MUY_LARGO', /hasta 366 días/],
    ['RANGO_FUTURO', /todavía no llegaron/],
    ['CAJA_SOLO_ADMIN', /caja.*solo un administrador/i],
    ['CAJA_SOLO_DEL_DIA', /Solo podés ver la caja de hoy/],
    ['INVITACION_INVALIDA', /link.*venció o ya se usó.*titular.*reenvíe/s],
    ['PASSWORD_ACTUAL_INCORRECTA', /contraseña actual no es correcta/],
    ['USUARIO_NO_PENDIENTE', /ya confirmó su email/],
    ['USUARIO_INACTIVO', /Activalo primero/],
    ['EMAIL_NO_EDITABLE', /ya confirmó su email.*no se puede cambiar/s],
  ])('%s tiene un mensaje en español sin nombres de enum', (code, pattern) => {
    const mensaje = mensajeDeCodigo(code);
    expect(mensaje).toMatch(pattern);
    expect(mensaje).not.toMatch(/[A-Z]{2,}_[A-Z_]+/);
  });

  it('deja pasar los códigos que no traduce', () => {
    expect(mensajeDeCodigo('OTRO_CODIGO')).toBeUndefined();
    expect(mensajeDeCodigo(undefined)).toBeUndefined();
  });
});

describe('getErrorMessage', () => {
  it('prefiere el mensaje del código sobre el texto crudo del servidor', () => {
    const error = apiError(409, { code: 'TRANSICION_INVALIDA', message: 'No se puede pasar de INGRESADO a ENTREGADO' });
    expect(getErrorMessage(error)).toBe(mensajeDeCodigo('TRANSICION_INVALIDA'));
    expect(getErrorMessage(error)).not.toMatch(/INGRESADO|ENTREGADO/);
  });

  it('usa el mensaje del servidor cuando el código no se traduce', () => {
    expect(getErrorMessage(apiError(409, { code: 'OTRO', message: 'Hola' }))).toBe('Hola');
  });
});

describe('getCamposInvalidos', () => {
  it('devuelve los mensajes por campo de un VALIDACION_FALLIDA', () => {
    const error = apiError(400, { code: 'VALIDACION_FALLIDA', details: { campos: { clienteTelefono: 'inválido', x: 3 } } });
    expect(getCamposInvalidos(error)).toEqual({ clienteTelefono: 'inválido' });
  });

  it('devuelve vacío para otros errores', () => {
    expect(getCamposInvalidos(apiError(409, { code: 'DATO_DUPLICADO' }))).toEqual({});
    expect(getCamposInvalidos(new Error('x'))).toEqual({});
  });
});

describe('errores de inventario en repuestos', () => {
  it('un 402 sin código ni mensaje explica que mover stock es PRO', () => {
    expect(getErrorMessage(apiError(402, {}), 'x')).toMatch(/plan PRO/);
  });

  it('un 402 con mensaje propio conserva ese mensaje', () => {
    expect(getErrorMessage(apiError(402, { message: 'Plan vencido' }), 'x')).toBe('Plan vencido');
  });

  it('STOCK_INSUFICIENTE con detalles dice cuánto hay disponible', () => {
    const error = apiError(400, { code: 'STOCK_INSUFICIENTE', details: { articuloId: 3, stock: 2, cantidad: 5 } });
    expect(getErrorMessage(error, 'x')).toMatch(/hay 2/);
  });
});

describe('mensajes de plan por código', () => {
  it.each([
    ['FUNCION_PRO', /función PRO/],
    ['EMPLEADOS_PLAN_FREE', /plan gratis permite 1 usuario/],
    ['SUSCRIPCION_NO_VIGENTE', /venció/],
    ['PLAN_SIN_SUSCRIPCION', /suscripción/],
    ['PLAN_FREE_SOLO_TITULAR', /volvió al plan gratis.*titular/],
    ['LIMITE_PLAN_ALCANZADO', /límite/],
  ])('%s se traduce a español claro', (code, pattern) => {
    const mensaje = mensajeDeCodigo(code);
    expect(mensaje).toMatch(pattern);
    expect(mensaje).not.toMatch(/FREE|_/);
  });
});

describe('mensajes de usuarios por código', () => {
  it('EMAIL_EN_USO pide usar otro email', () => {
    expect(mensajeDeCodigo('EMAIL_EN_USO')).toBe('Ya existe una cuenta con ese email. Usá otro.');
  });

  it('PASSWORD_DEMASIADO_LARGA explica el límite', () => {
    expect(mensajeDeCodigo('PASSWORD_DEMASIADO_LARGA')).toBe('La contraseña es demasiado larga. Usá hasta 72 caracteres sin acentos ni emojis.');
  });
});
