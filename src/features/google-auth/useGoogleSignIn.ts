import { useCallback, useRef, useState } from 'react';
import { useGoogleAuthMutation } from '../../api/mutations/googleAuth.mutations';
import { getApiErrorBody, hasApiErrorCode, mensajeDeCodigo } from '../../api/errors';
import { useRetryAfter } from '../../hooks/useRetryAfter';
import { showSuccess } from '../../utils/toast';
import { GOOGLE_ERROR_CODES, type GoogleSessionResponse } from './contract';

/** A Google account with no workshop yet: the credential is kept to finish the registration. */
export interface PendingGoogleRegistration {
  credential: string;
  email: string;
  nombreSugerido: string | null;
}

/** Shared by the sign-in and sign-up screens: runs the credential and tells the screen what happened. */
export const useGoogleSignIn = (onSession: (session: GoogleSessionResponse) => void) => {
  const mutation = useGoogleAuthMutation();
  const retryAfter = useRetryAfter();
  const [pending, setPending] = useState<PendingGoogleRegistration | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [soloTitular, setSoloTitular] = useState(false);
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);

  const submitCredential = useCallback(async (credential: string) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setNotice(null);
    setSoloTitular(false);
    try {
      const response = await mutation.mutateAsync({ credential });
      if (response.estado === 'SESION') {
        showSuccess('Sesión iniciada correctamente');
        onSession(response);
      } else {
        setPending({ credential, email: response.email, nombreSugerido: response.nombreSugerido });
      }
    } catch (error) {
      const code = getApiErrorBody(error)?.code;
      setSoloTitular(hasApiErrorCode(error, 'PLAN_FREE_SOLO_TITULAR'));
      if (code === GOOGLE_ERROR_CODES.invalidCredential || code === GOOGLE_ERROR_CODES.pendingInvitation) {
        setNotice(mensajeDeCodigo(code) ?? null);
      }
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
