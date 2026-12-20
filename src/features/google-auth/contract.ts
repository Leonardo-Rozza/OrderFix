import type { AuthResponse } from '../../types';

/**
 * Contract of `POST /api/auth/google` and of the reauthentication endpoints.
 * Everything the backend agreed to lives here, so a contract change is one edit.
 */
export const GOOGLE_AUTH_PATH = '/auth/google';

export const GOOGLE_ERROR_CODES = {
  invalidCredential: 'GOOGLE_CREDENCIAL_INVALIDA',
  pendingInvitation: 'INVITACION_PENDIENTE',
  /** The account is already linked to another Google identity. */
  otherGoogleAccount: 'GOOGLE_CUENTA_YA_VINCULADA',
  /** A reauthentication with Google was rejected (400); sign-in answers GOOGLE_CREDENCIAL_INVALIDA instead. */
  rejectedConfirmation: 'GOOGLE_CONFIRMACION_INVALIDA',
  /** Google did not answer the API (503). Nothing is wrong with the session: try again. */
  noResponse: 'GOOGLE_NO_RESPONDE',
} as const;

/** Either way of saying "Google did not confirm who you are": on sign-in or on a reauthentication. */
export const isGoogleRejection = (code: string | null | undefined): boolean =>
  code === GOOGLE_ERROR_CODES.invalidCredential || code === GOOGLE_ERROR_CODES.rejectedConfirmation;

export interface GoogleAuthRequest {
  /** Google OAuth access token, as returned by the Google Identity Services token client. */
  accessToken: string;
  /** Only sent to finish a pending registration. */
  nombreTaller?: string;
  nombreAdmin?: string;
  telefonoTaller?: string;
  documentosAceptados?: number[];
}

export type GoogleSessionResponse = AuthResponse & { estado: 'SESION' };
export interface GooglePendingRegistration {
  estado: 'REGISTRO_PENDIENTE';
  email: string;
  nombreSugerido: string | null;
}
export type GoogleAuthResponse = GoogleSessionResponse | GooglePendingRegistration;

/** Reauthentication body fragment: a Google access token instead of the current password. */
export interface GoogleReauthProof {
  credencialGoogle: string;
}

/** What the person typed or confirmed to prove who they are again: the current password, or Google. */
export type ReauthSecret = string | GoogleReauthProof;

const MAX_GOOGLE_CREDENTIAL = 8192;

/** Request-body fragment for a reauthentication secret, or null when it is not sendable. */
export const reauthSecretBody = (secret: ReauthSecret): { passwordActual: string } | GoogleReauthProof | null => {
  if (typeof secret === 'string') return secret.trim() && secret.length <= 100 ? { passwordActual: secret } : null;
  const credential = secret.credencialGoogle;
  return credential.trim() && credential.length <= MAX_GOOGLE_CREDENTIAL ? { credencialGoogle: credential } : null;
};
