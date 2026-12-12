/**
 * Teléfono válido según el backend (`@TelefonoValido`): solo dígitos, espacios y
 * `+ - ( )`, con al menos 6 dígitos. El largo máximo (20) lo valida cada formulario.
 */
const TELEFONO_REGEX = /^(?=(?:[^0-9]*[0-9]){6})[0-9 +\-()]+$/;

export const TELEFONO_MAX = 20;

export const MENSAJE_TELEFONO_INVALIDO = 'Ingresá un teléfono válido, por ejemplo 11 5555-0000';

export const esTelefonoValido = (value: string): boolean => TELEFONO_REGEX.test(value.trim());
