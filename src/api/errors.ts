import axios from 'axios';
import type { ApiErrorBody } from '../types';
import { MOTIVO_NO_ELIMINABLE, MOTIVO_ORDEN_CERRADA } from '../config/reparacionReglas';
import { MOTIVO_ARTICULO_EN_USO } from '../config/inventarioReglas';
import {
  MENSAJE_EMAIL_DUPLICADO,
  MENSAJE_TELEFONO_DUPLICADO,
  MOTIVO_CLIENTE_CON_EQUIPOS,
  MOTIVO_EQUIPO_CON_REPARACIONES,
} from '../config/clientesReglas';

/** Extrae el contrato de error sin acoplar formularios a la forma interna de Axios. */
export const getApiErrorBody = (error: unknown): ApiErrorBody | undefined => {
  if (!axios.isAxiosError<ApiErrorBody>(error)) return undefined;
  return error.response?.data;
};

export const hasApiErrorCode = (error: unknown, code: string) =>
  getApiErrorBody(error)?.code === code;

/** Un taller que volvió al plan gratis: solo el titular puede entrar. */
export const MENSAJE_SOLO_TITULAR = 'Tu taller volvió al plan gratis. Pedile al titular que active PRO para volver a entrar.';

/**
 * Mensajes en español para los errores de dominio del backend, por `code`.
 * Es el único lugar donde se traduce un código: nunca se muestran nombres de enum.
 */
const MENSAJES_POR_CODIGO: Record<string, string> = {
  REPARACION_CERRADA: MOTIVO_ORDEN_CERRADA,
  PRECIO_FINAL_REQUERIDO: 'Para entregar, cancelar o abandonar la reparación confirmá el precio final o el cargo por revisión (puede ser $0).',
  REPARACION_NO_ELIMINABLE: MOTIVO_NO_ELIMINABLE,
  ESTADO_INICIAL_INVALIDO: 'Una reparación nueva solo puede empezar como Ingresado, En diagnóstico o En proceso.',
  TRANSICION_INVALIDA: 'Ese cambio de estado no está permitido desde el estado actual. Actualizá la pantalla y probá de nuevo.',
  VALOR_DEMASIADO_LARGO: 'Alguno de los textos es demasiado largo. Acortalo e intentá de nuevo.',
  DATO_DUPLICADO: 'Ya existe un registro con esos datos. Revisá el teléfono o el email.',
  CLIENTE_TELEFONO_DUPLICADO: MENSAJE_TELEFONO_DUPLICADO,
  CLIENTE_EMAIL_DUPLICADO: MENSAJE_EMAIL_DUPLICADO,
  ORDEN_INVALIDO: 'No reconocemos ese orden de la lista. Elegí otro orden e intentá de nuevo.',
  EMAIL_EN_USO: 'Ya existe una cuenta con ese email. Usá otro.',
  PASSWORD_DEMASIADO_LARGA: 'La contraseña es demasiado larga. Usá hasta 72 caracteres sin acentos ni emojis.',
  INVITACION_INVALIDA: 'El link de la invitación venció o ya se usó. Pedile al titular del taller que te la reenvíe.',
  PASSWORD_ACTUAL_INCORRECTA: 'La contraseña actual no es correcta.',
  USUARIO_NO_PENDIENTE: 'Este empleado ya confirmó su email, no hace falta reenviar la invitación.',
  USUARIO_INACTIVO: 'Este empleado está desactivado. Activalo primero para reenviarle la invitación.',
  EMAIL_NO_EDITABLE: 'Este empleado ya confirmó su email y no se puede cambiar.',
  DATOS_INVALIDOS: 'Alguno de los datos no es válido. Revisalos e intentá de nuevo.',
  VALIDACION_FALLIDA: 'Revisá los campos marcados e intentá de nuevo.',
  LIMITE_PLAN_ALCANZADO: 'Alcanzaste el límite de reparaciones de tu plan este mes.',
  FUNCION_PRO: 'Esto es una función PRO. Activá PRO para usarla.',
  EMPLEADOS_PLAN_FREE: 'El plan gratis permite 1 usuario. Para sumar empleados activá PRO.',
  SUSCRIPCION_NO_VIGENTE: 'Tu suscripción venció. Activá PRO de nuevo para volver a usar estas funciones.',
  PLAN_SIN_SUSCRIPCION: 'Tu taller no tiene una suscripción activa.',
  PLAN_FREE_SOLO_TITULAR: MENSAJE_SOLO_TITULAR,
  GOOGLE_CREDENCIAL_INVALIDA: 'No pudimos confirmar tu cuenta de Google. Probá de nuevo.',
  GOOGLE_CONFIRMACION_INVALIDA: 'No pudimos confirmar tu cuenta de Google. Probá de nuevo.',
  GOOGLE_CUENTA_YA_VINCULADA: 'Este email ya está unido a otra cuenta de Google. Entrá con esa cuenta o con tu contraseña.',
  GOOGLE_NO_RESPONDE: 'Google no respondió. Probá de nuevo en un momento.',
  INVITACION_PENDIENTE: 'Tenés una invitación pendiente. Aceptala desde el email que te enviamos para poder entrar.',
  CLIENTE_CON_EQUIPOS: MOTIVO_CLIENTE_CON_EQUIPOS,
  EQUIPO_CON_REPARACIONES: MOTIVO_EQUIPO_CON_REPARACIONES,
  ARTICULO_EN_USO: MOTIVO_ARTICULO_EN_USO,
  ARTICULO_ARCHIVADO: 'El artículo está archivado. Reactivalo para usarlo.',
  STOCK_INSUFICIENTE: 'No hay stock suficiente de ese artículo.',
  VENTA_OPERACION_CONFLICTO: 'Esta cuenta ya se había cobrado. Revisala en la lista de ventas antes de cobrar de nuevo.',
  TOTAL_DEMASIADO_ALTO: 'El total es demasiado alto. Revisá los precios y las cantidades.',
  VENTAS_SOLO_DEL_DIA: 'Ves solo tus ventas de hoy. El resto las ve un administrador.',
  VENTA_ANULAR_SOLO_ADMIN: 'Pasaron más de 10 minutos. Pedile a un administrador que la anule.',
  VENTA_YA_ANULADA: 'Esta venta ya estaba anulada.',
  SALIDA_OPERACION_CONFLICTO: 'Esta salida ya se había registrado con otros datos. Revisala en la lista antes de cargarla de nuevo.',
  SALIDA_FECHA_INVALIDA: 'La fecha tiene que ser de hoy o de los últimos 12 meses.',
  SALIDA_FECHA_SOLO_HOY: 'Una salida de otro día la registra un administrador.',
  SALIDA_SOLO_TITULAR: 'Los sueldos y los retiros los registra el titular del taller.',
  SALIDA_ANULAR_SOLO_ADMIN: 'Pasaron más de 10 minutos. Pedile a un administrador que la anule.',
  SALIDA_YA_ANULADA: 'Esta salida ya estaba anulada.',
  SALIDAS_SOLO_DEL_DIA: 'Ves solo tus salidas de hoy. El resto las ve un administrador.',
  SALIDAS_SOLO_ADMIN: 'El total de salidas lo ve solo un administrador.',
  ARQUEO_INICIO_SOLO_ADMIN: 'El cierre de caja lo empieza un administrador.',
  ARQUEO_SIN_INICIAR: 'La caja está sin empezar. La empieza un administrador, anotando cuánto efectivo hay.',
  ARQUEO_DEJADO_INVALIDO: 'No puede quedar en la caja más de lo que contaste.',
  ARQUEO_CAMBIO: 'Hubo un movimiento de efectivo mientras contabas. Revisá el total y cerrá la caja de nuevo.',
  ARQUEO_OPERACION_CONFLICTO: 'Este conteo ya se había guardado con otros datos. Revisalo en el historial antes de hacerlo de nuevo.',
  ARQUEO_YA_ANULADO: 'Este cierre ya estaba anulado.',
  ARQUEO_NO_ES_EL_ULTIMO: 'Ya hay un cierre más nuevo. Solo se puede anular el último.',
  ARQUEO_ANULAR_SOLO_ADMIN: 'Pasaron más de 10 minutos. Pedile a un administrador que lo anule.',
  RANGO_INVALIDO: 'Las fechas no son válidas. Elegí un día de inicio que no sea posterior al día final.',
  RANGO_MUY_LARGO: 'El período puede tener hasta 366 días (un año). Elegí uno más corto.',
  RANGO_FUTURO: 'El período no puede incluir días que todavía no llegaron. Elegí fechas hasta hoy.',
  CAJA_SOLO_ADMIN: 'La caja la ve solo un administrador.',
  CAJA_SOLO_DEL_DIA: 'Solo podés ver la caja de hoy.',
  CLIENTE_SIN_TELEFONO: 'Este cliente no tiene teléfono cargado. Agregalo en su ficha para avisarle por WhatsApp.',
  AVISO_NO_REVERSIBLE: 'Este aviso no se puede deshacer.',
  REPUESTO_SIN_DEVOLVER_INVALIDO: 'Alguno de los repuestos elegidos ya no está en la reparación. Actualizá la pantalla y probá de nuevo.',
};

/** Un 402 sin código ni mensaje: el único caso es un taller FREE que movería stock del inventario. */
export const MENSAJE_INVENTARIO_PRO = 'Descontar del inventario es una función del plan PRO. Cargá el repuesto a mano o pasá a PRO.';

const NO_ENCONTRADO = 'No encontramos lo que buscabas. Puede haber sido eliminado.';

/** Mensaje claro para un `code` conocido; `undefined` si el código no se traduce acá. */
export const mensajeDeCodigo = (
  code: string | undefined,
  details?: Record<string, unknown>,
): string | undefined => {
  if (!code) return undefined;
  if (code === 'STOCK_INSUFICIENTE' && typeof details?.stock === 'number') {
    return `No hay stock suficiente: hay ${details.stock} disponible${details.stock === 1 ? '' : 's'}.`;
  }
  if (MENSAJES_POR_CODIGO[code]) return MENSAJES_POR_CODIGO[code];
  if (code.endsWith('_NO_ENCONTRADO')) return NO_ENCONTRADO;
  return undefined;
};

/**
 * Mensajes por campo de un 400 VALIDACION_FALLIDA (`details.campos`).
 * Devuelve `{}` si el error no es de validación o no trae campos.
 */
export const getCamposInvalidos = (error: unknown): Record<string, string> => {
  const body = getApiErrorBody(error);
  if (body?.code !== 'VALIDACION_FALLIDA') return {};
  const campos = body.details?.campos;
  if (!campos || typeof campos !== 'object') return {};
  return Object.fromEntries(
    Object.entries(campos).filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
  );
};
