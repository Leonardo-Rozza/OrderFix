import { z } from 'zod';

/**
 * Regla de los textos que escribe una persona. Es la misma del backend (`Textos` y `@Texto`):
 * se limpian los caracteres invisibles y los espacios de más, y los emojis se rechazan con un aviso.
 */
const INVISIBLES = /\p{Cf}|\uFE0E|\uFE0F/gu;
const EMOJIS = /(?![°©®™№])[\p{So}\p{Cs}\p{Co}\p{Cn}\p{Emoji_Presentation}\p{Emoji_Modifier}]|\u20E3/u;
const TODOS_LOS_EMOJIS = new RegExp(EMOJIS.source, 'gu');

export const MENSAJE_SIN_EMOJIS = 'Acá va solo texto: sacá los emojis.';

/** Un renglón: cualquier tira de espacios, saltos o caracteres de control queda en un solo espacio. */
export const limpiarTexto = (valor: string): string =>
  valor.replace(INVISIBLES, '').replace(/[\p{Cc}\p{Z}]+/gu, ' ').trim();

/** Varios renglones: se conservan los saltos, con un renglón vacío seguido como mucho. */
export const limpiarRenglones = (valor: string): string =>
  valor.replace(INVISIBLES, '').split(/\r\n|[\n\v\f\r\u0085\u2028\u2029]/)
    .map(limpiarTexto).join('\n').replace(/\n{3,}/g, '\n\n').trim();

export const tieneEmojis = (valor: string): boolean => EMOJIS.test(valor);

/** Para completar un campo con un dato guardado antes de que se rechazaran los emojis. */
export const sinEmojis = (valor: string): string => limpiarTexto(valor.replace(TODOS_LOS_EMOJIS, ' '));

const mensajeMaximo = (max: number) => `Máximo ${max} caracteres`;
const noTieneEmojis = (valor: string) => !tieneEmojis(valor);

/** Campo de texto de un renglón. Lo que entrega el formulario ya viene limpio. */
export const texto = (max: number, mensaje = mensajeMaximo(max)) =>
  z.string().overwrite(limpiarTexto).max(max, mensaje).refine(noTieneEmojis, MENSAJE_SIN_EMOJIS);

/** Campo de texto de varios renglones (un `textarea`). */
export const textoLargo = (max: number, mensaje = mensajeMaximo(max)) =>
  z.string().overwrite(limpiarRenglones).max(max, mensaje).refine(noTieneEmojis, MENSAJE_SIN_EMOJIS);

/** Texto que se guarda tal cual se escribió: el PIN y el patrón de un equipo. */
export const textoExacto = (max: number) =>
  z.string().max(max, mensajeMaximo(max)).refine(noTieneEmojis, MENSAJE_SIN_EMOJIS);

/** Error de un texto ya limpio, para los formularios que no usan un esquema. */
export const errorDeTexto = (limpio: string, max: number): string | undefined =>
  tieneEmojis(limpio) ? MENSAJE_SIN_EMOJIS : limpio.length > max ? mensajeMaximo(max) : undefined;
