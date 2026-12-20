import { isAxiosError } from 'axios';
import { useCallback, useRef, useState } from 'react';
import { useGoogleAuthMutation } from '../../api/mutations/googleAuth.mutations';
import { getApiErrorBody, hasApiErrorCode, mensajeDeCodigo } from '../../api/errors';
import { useRetryAfter } from '../../hooks/useRetryAfter';
import { showSuccess } from '../../utils/toast';
import type { GoogleSessionResponse } from './contract';

/** A Google account with no workshop yet: the access token is kept to finish the registration. */
export interface PendingGoogleRegistration {
  accessToken: string;
  email: string;
  nombreSugerido: string | null;
}

/**
 * What to tell after a failed Google sign-in. A 401 without code is an inactive account or workshop: the server
 * answers like a wrong password, which would make no sense to someone who never typed one.
 */
const googleFailureMessage = (code: string | undefined, status: number | undefined): string => {
  if (code) return mensajeDeCodigo(code) ?? MENSAJE_GOOGLE_FALLO;
  if (status === 401) return 'No pudimos entrar con esta cuenta. Si tu acceso o el taller fueron desactivados, hablá con el titular.';
  return MENSAJE_GOOGLE_FALLO;
};

const MENSAJE_GOOGLE_FALLO = 'No pudimos entrar con Google. Probá de nuevo en un momento.';

/** Shared by the sign-in and sign-up screens: runs the credential and tells the screen what happened. */
export const useGoogleSignIn = (onSession: (session: GoogleSessionResponse) => void) => {
  const mutation = useGoogleAuthMutation();
  const retryAfter = useRetryAfter();
  const [pending, setPending] = useState<PendingGoogleRegistration | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [soloTitular, setSoloTitular] = useState(false);
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);

  const submitCredential = useCallback(async (accessToken: string) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setNotice(null);
    setSoloTitular(false);
    try {
      const response = await mutation.mutateAsync({ accessToken });
      if (response.estado === 'SESION') {
        showSuccess('Sesión iniciada correctamente');
        onSession(response);
      } else {
        setPending({ accessToken, email: response.email, nombreSugerido: response.nombreSugerido });
      }
    } catch (error) {
      const code = getApiErrorBody(error)?.code;
      const status = isAxiosError(error) ? error.response?.status : undefined;
      const soloTitular = hasApiErrorCode(error, 'PLAN_FREE_SOLO_TITULAR');
      setSoloTitular(soloTitular);
      // The 429 shows its own countdown and "solo el titular" its own notice.
      if (!soloTitular && status !== 429) setNotice(googleFailureMessage(code, status));
      retryAfter.startRetryAfter(error);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }, [mutation, onSession, retryAfter]);

  return {
    submitCredential,
    busy: busy || retryAfter.isCoolingDown,
    retryAfter,
    pending,
    clearPending: () => setPending(null),
    notice: notice ?? (retryAfter.isCoolingDown ? `Demasiados intentos. Reintentá en ${retryAfter.secondsRemaining} s.` : null),
    soloTitular,
  };
};
