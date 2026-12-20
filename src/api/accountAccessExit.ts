import { apiClient } from './axios';
import { reauthSecretBody, type ReauthSecret } from '../features/google-auth/contract';

/** Baja del principal actual. La contraseña sólo vive durante esta petición. */
export const deactivateOwnAccess = async (secret: ReauthSecret, signal: AbortSignal): Promise<void> => {
  const proof = reauthSecretBody(secret);
  if (!proof) throw new Error('Contraseña actual inválida.');
  const response = await apiClient.post<void>('/cuenta/baja-acceso', { ...proof, confirmado: true }, {
    signal, timeout: 20_000, errorMode: 'inline', sessionValidation: 'profile',
  });
  signal.throwIfAborted();
  if (response.status !== 204) throw new Error('No pudimos confirmar el resultado de la baja.');
};
