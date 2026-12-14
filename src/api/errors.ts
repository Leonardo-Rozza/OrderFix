import axios from 'axios';
import type { ApiErrorBody } from '../types';
import { AYUDA_PRECIO_FINAL, MOTIVO_NO_ELIMINABLE, MOTIVO_ORDEN_CERRADA } from '../config/reparacionReglas';

/** Extrae el contrato de error sin acoplar formularios a la forma interna de Axios. */
export const getApiErrorBody = (error: unknown): ApiErrorBody | undefined => {
  if (!axios.isAxiosError<ApiErrorBody>(error)) return undefined;
  return error.response?.data;
};

export const hasApiErrorCode = (error: unknown, code: string) =>
  getApiErrorBody(error)?.code === code;

/**
 * Mensajes en español para los errores de dominio del backend, por `code`.
 * Es el único lugar donde se traduce un código: nunca se muestran nombres de enum.
 */
const MENSAJES_POR_CODIGO: Record<string, string> = {
  REPARACION_CERRADA: MOTIVO_ORDEN_CERRADA,
  PRECIO_FINAL_REQUERIDO: `Para entregar la orden cargá el precio final; para cancelarla, indicá el cargo por revisión. ${AYUDA_PRECIO_FINAL}`,
  REPARACION_NO_ELIMINABLE: MOTIVO_NO_ELIMINABLE,
  ESTADO_INICIAL_INVALIDO: 'Una orden nueva solo puede empezar como Ingresado, En diagnóstico o En proceso.',
  TRANSICION_INVALIDA: 'Ese cambio de estado no está permitido desde el estado actual. Actualizá la pantalla y probá de nuevo.',
  VALOR_DEMASIADO_LARGO: 'Alguno de los textos es demasiado largo. Acortalo e intentá de nuevo.',
  DATO_DUPLICADO: 'Ya existe un registro con esos datos. Revisá el teléfono o el email.',
  CLIENTE_TELEFONO_DUPLICADO: 'Ya tenés un cliente con ese teléfono.',
  DATOS_INVALIDOS: 'Alguno de los datos no es válido. Revisalos e intentá de nuevo.',
  VALIDACION_FALLIDA: 'Revisá los campos marcados e intentá de nuevo.',
  LIMITE_PLAN_ALCANZADO: 'Alcanzaste el límite de reparaciones de tu plan este mes.',
  SUSCRIPCION_NO_VIGENTE: 'La suscripción de tu taller no está vigente.',
  PLAN_SIN_SUSCRIPCION: 'Tu taller no tiene una suscripción activa.',
  CLIENTE_CON_EQUIPOS: 'No se puede eliminar un cliente que tiene equipos. Primero eliminá o pasá sus equipos a otro cliente.',
  EQUIPO_CON_REPARACIONES: 'No se puede eliminar un equipo que tiene reparaciones registradas.',
};

const NO_ENCONTRADO = 'No encontramos lo que buscabas. Puede haber sido eliminado.';

/** Mensaje claro para un `code` conocido; `undefined` si el código no se traduce acá. */
export const mensajeDeCodigo = (code: string | undefined): string | undefined => {
  if (!code) return undefined;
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
