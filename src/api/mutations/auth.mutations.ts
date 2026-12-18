import { useMutation } from '@tanstack/react-query';
import type { AuthResponse, LoginRequest, RegisterRequest } from '../../types';
import { getErrorMessage, showError, showSuccess } from '../../utils/toast';
import { getRetryAfterSeconds } from '../../utils/retryAfter';
import { publicClient } from '../axios';
import { noteTokenReceipt } from '../../utils/serverClock';
import { getApiErrorBody, hasApiErrorCode } from '../errors';
import { LEGAL_OUTDATED_CODE } from '../legal';

const authErrorMessage = (error: unknown, fallback: string) =>
  getRetryAfterSeconds(error) != null
    ? 'Demasiadas solicitudes. Esperá el tiempo indicado antes de volver a intentar.'
    : getErrorMessage(error, fallback);

const loginUser = async (credentials: LoginRequest): Promise<AuthResponse> => {
  const { data } = await publicClient.post<AuthResponse>('/auth/login', credentials);
  noteTokenReceipt(data.token);
  return data;
};

const registerTaller = async (input: RegisterRequest): Promise<AuthResponse> => {
  const { data } = await publicClient.post<AuthResponse>('/auth/register', input);
  noteTokenReceipt(data.token);
  return data;
};

export const useLoginMutation = () => {
  return useMutation({
    mutationFn: loginUser,
    onSuccess: () => {
      showSuccess('Sesión iniciada correctamente');
    },
    onError: (error) => {
      // The login page explains this one inline; a toast would repeat it.
      if (hasApiErrorCode(error, 'PLAN_FREE_SOLO_TITULAR')) return;
      showError(authErrorMessage(error, 'Email o contraseña incorrectos'));
    },
  });
};

export const useRegisterMutation = () => {
  return useMutation({
    mutationFn: registerTaller,
    retry: false,
    gcTime: 0,
    onSuccess: () => {
      showSuccess('¡Taller creado! Bienvenido a OrdenFix');
    },
    onError: (error) => {
      // The register page explains outdated legal documents inline and refetches them.
      if (!hasApiErrorCode(error, LEGAL_OUTDATED_CODE)) showError(authErrorMessage(error, 'No se pudo crear el taller'));
    },
  });
};

/* ---------- Recuperación de contraseña y verificación de email (§4.1) ----------
   Van por publicClient: son endpoints públicos y un 401/403 acá no debe desloguear. */

export const useOlvidePasswordMutation = () => {
  return useMutation({
    // Siempre 200 (no revela si el email existe); el éxito se comunica en la pantalla.
    mutationFn: async (email: string) => {
      await publicClient.post('/auth/password/olvide', { email });
    },
    onError: (error) => showError(authErrorMessage(error, 'No se pudo enviar el email. Probá de nuevo.')),
  });
};

export const useResetPasswordMutation = () => {
  return useMutation({
    mutationFn: async (payload: { token: string; nuevaPassword: string }) => {
      await publicClient.post('/auth/password/reset', payload);
    },
    onSuccess: () => showSuccess('Contraseña actualizada. Ya podés iniciar sesión.'),
    onError: (error) => showError(authErrorMessage(error, 'El link no es válido o ya venció.')),
  });
};

export const useVerificarEmailMutation = () => {
  return useMutation({
    // El resultado se muestra en la pantalla (sin toast de error: puede ser un token viejo).
    mutationFn: async (token: string) => {
      await publicClient.post('/auth/verificar-email', { token });
    },
  });
};

export const useReenviarVerificacionMutation = () => {
  return useMutation({
    // Siempre 200 (reenvía solo si la cuenta existe y no está verificada).
    mutationFn: async (email: string) => {
      await publicClient.post('/auth/verificar-email/reenviar', { email });
    },
    onSuccess: () => showSuccess('Listo: si tu cuenta lo necesita, te reenviamos el email.'),
    onError: (error) => showError(authErrorMessage(error, 'No se pudo reenviar. Probá de nuevo.')),
  });
};

export const useAceptarInvitacionMutation = () => {
  return useMutation({
    // No devuelve sesión: la persona entra después con su email y la contraseña que eligió.
    mutationFn: async (payload: { token: string; nuevaPassword: string }) => {
      await publicClient.post('/auth/invitacion/aceptar', payload);
    },
    onSuccess: () => showSuccess('Listo, ya tenés tu contraseña. Ingresá con tu email.'),
    onError: (error) => {
      // La pantalla explica estos dos junto al formulario.
      const code = getApiErrorBody(error)?.code;
      if (code === 'INVITACION_INVALIDA' || code === 'PASSWORD_DEMASIADO_LARGA') return;
      showError(authErrorMessage(error, 'No se pudo crear la contraseña. Probá de nuevo.'));
    },
  });
};
