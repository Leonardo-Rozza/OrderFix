import { useMutation } from '@tanstack/react-query';
import axios from 'axios';
import { publicClient } from '../axios';
import { noteTokenReceipt } from '../../utils/serverClock';
import { getErrorMessage, showError } from '../../utils/toast';
import { getRetryAfterSeconds } from '../../utils/retryAfter';
import { getApiErrorBody } from '../errors';
import { LEGAL_OUTDATED_CODE } from '../legal';
import { markGoogleAuthDisabledByApi } from '../../features/google-auth/availability';
import { GOOGLE_AUTH_PATH, GOOGLE_ERROR_CODES, type GoogleAuthRequest, type GoogleAuthResponse } from '../../features/google-auth/contract';

const signInWithGoogle = async (request: GoogleAuthRequest): Promise<GoogleAuthResponse> => {
  const { data } = await publicClient.post<GoogleAuthResponse>(GOOGLE_AUTH_PATH, request);
  if (data.estado === 'SESION') noteTokenReceipt(data.token);
  return data;
};

/** Errors the screens explain inline; a toast would repeat them. */
const EXPLAINED_INLINE = new Set<string>([
  'PLAN_FREE_SOLO_TITULAR', LEGAL_OUTDATED_CODE, GOOGLE_ERROR_CODES.invalidCredential, GOOGLE_ERROR_CODES.pendingInvitation,
  GOOGLE_ERROR_CODES.noResponse,
]);

export const isGoogleAuthUnavailable = (error: unknown): boolean =>
  axios.isAxiosError(error) && error.response?.status === 404;

export const useGoogleAuthMutation = () => useMutation({
  mutationFn: signInWithGoogle,
  retry: false,
  gcTime: 0,
  onError: (error) => {
    if (isGoogleAuthUnavailable(error)) { markGoogleAuthDisabledByApi(); return; }
    const code = getApiErrorBody(error)?.code;
    if (code && EXPLAINED_INLINE.has(code)) return;
    showError(getRetryAfterSeconds(error) != null
      ? 'Demasiadas solicitudes. Esperá el tiempo indicado antes de volver a intentar.'
      : getErrorMessage(error, 'No pudimos entrar con Google. Probá de nuevo.'));
  },
});
