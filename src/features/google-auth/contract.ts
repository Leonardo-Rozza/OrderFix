import type { AuthResponse } from '../../types';

/**
 * Contract of `POST /api/auth/google` and of the reauthentication endpoints.
 * Everything the backend agreed to lives here, so a contract change is one edit.
 */
export const GOOGLE_AUTH_PATH = '/auth/google';

export const GOOGLE_ERROR_CODES = {
  invalidCredential: 'GOOGLE_CREDENCIAL_INVALIDA',
  pendingInvitation: 'INVITACION_PENDIENTE',
} as const;

export interface GoogleAuthRequest {
  /** Google ID token, as returned by Google Identity Services. */
  credential: string;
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

/** Reauthentication body fragment: a Google ID token instead of the current password. */
export interface GoogleReauthProof {
  credencialGoogle: string;
}
