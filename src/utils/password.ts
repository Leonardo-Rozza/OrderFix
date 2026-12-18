/** BCrypt solo usa los primeros 72 bytes: el backend rechaza más que eso. */
export const MAX_PASSWORD_BYTES = 72;

export const MENSAJE_PASSWORD_LARGA = 'Usá hasta 72 caracteres sin acentos ni emojis.';

/** Largo en bytes UTF-8: un acento o un emoji ocupan más de un byte. */
export const passwordBytes = (password: string) => new TextEncoder().encode(password).length;

export const passwordFitsBytes = (password: string) => passwordBytes(password) <= MAX_PASSWORD_BYTES;
