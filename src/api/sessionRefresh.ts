import axios from 'axios';
import { refreshClient } from './axios';
import { authStore } from '../store/auth.store';
import { hasSessionClaims, sessionKey } from '../utils/jwt';
import { noteTokenReceipt } from '../utils/serverClock';

/**
 * - renewed: the store holds the new token.
 * - ended: the server refused (401, including SESION_VENCIDA, or 403: an expired
 *   token can answer either) for the current session.
 * - unavailable: network/5xx/garbled body; keep the current token and try later.
 * - stale: the session changed while the request was in flight; nothing to do.
 */
export type RefreshOutcome = 'renewed' | 'ended' | 'unavailable' | 'stale';

let inflight: Promise<RefreshOutcome> | null = null;

/** Single-flight renewal of the current access token. Never throws. */
export const refreshSession = (): Promise<RefreshOutcome> => {
  if (inflight) return inflight;
  const sent = authStore.getState().token;
  if (!sent) return Promise.resolve('stale');
  const session = sessionKey(sent);
  const sameSession = () => sessionKey(authStore.getState().token) === session;

  const run = refreshClient
    .post('/auth/refresh', undefined, { headers: { Authorization: `Bearer ${sent}` }, timeout: 15_000 })
    .then<RefreshOutcome>((response) => {
      if (!sameSession()) return 'stale';
      const body = response.data as { token?: unknown; email?: unknown; emailVerificado?: unknown } | null;
      const token = body?.token;
      if (typeof token !== 'string' || !hasSessionClaims(token) || sessionKey(token) !== session) return 'unavailable';
      noteTokenReceipt(token);
      authStore.getState().renewSession(
        token,
        typeof body?.email === 'string' ? body.email : undefined,
        typeof body?.emailVerificado === 'boolean' ? body.emailVerificado : undefined,
      );
      return 'renewed';
    })
    .catch<RefreshOutcome>((error: unknown) => {
      if (!sameSession()) return 'stale';
      const status = axios.isAxiosError(error) ? error.response?.status : undefined;
      if (status === 401 || status === 403) return 'ended';
      return 'unavailable';
    })
    .finally(() => { inflight = null; });
  inflight = run;
  return run;
};
