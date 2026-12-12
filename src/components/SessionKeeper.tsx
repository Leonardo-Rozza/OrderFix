import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { refreshSession, type RefreshOutcome } from '../api/sessionRefresh';
import { authStore, startCrossTabSync, useAuth } from '../store/auth.store';
import { handOffLoginState } from '../store/loginHandoff';
import { releaseUnsavedChangesGuards } from '../lib/unsavedChangesLifecycle';
import { getSessionId, hasSessionClaims, tokenExpiresAt, tokenIssuedAt } from '../utils/jwt';
import { serverNow } from '../utils/serverClock';
import { ACTIVITY_EVENTS, recordActivity } from '../utils/sessionActivity';
import { FormActions, Modal } from './Modal';
import { btnPrimary } from './ui';

/** Renew the token on activity only when the current one is at least this old. */
export const RENEW_AFTER_MS = 60_000;
/** The "still there?" dialog opens this long before the token expires. */
export const WARNING_BEFORE_MS = 120_000;
/** Shorter tokens never warn: the dialog would open as soon as they are issued. */
const MIN_LIFETIME_FOR_WARNING_MS = 240_000;
const ACTIVITY_THROTTLE_MS = 1_000;
const RETRY_AFTER_FAILURE_MS = 10_000;
export type SessionEndReason = 'idle' | 'max';

/**
 * Keeps an active session alive and closes an idle one. Mounted once at the
 * router root; it renders nothing unless the session is about to expire.
 */
export const SessionKeeper = () => {
  const navigate = useNavigate();
  const { token, isAuthenticated } = useAuth();
  const [warning, setWarning] = useState(false);
  const [renewFailed, setRenewFailed] = useState(false);
  const [renewing, setRenewing] = useState(false);
  const lastActivityWrite = useRef(0);
  const lastFailure = useRef(0);
  // The server caps `exp` at login + max lifetime: when a renewal did not move it
  // forward, the end of this session is the cap, not inactivity.
  const lastExp = useRef<{ sid: string | null; exp: number | null; token: string | null }>({ sid: null, exp: null, token: null });
  const capped = useRef(false);
  const continueButton = useRef<HTMLButtonElement>(null);
  const active = isAuthenticated && hasSessionClaims(token);

  useEffect(() => startCrossTabSync(), []);

  const endSession = useCallback((reason?: SessionEndReason) => {
    setWarning(false);
    // Un formulario sucio no debe interceptar el cierre (igual que en el logout por 401).
    releaseUnsavedChangesGuards();
    const state = reason ? { sessionExpired: reason } : undefined;
    // El guard puede redirigir a /login sin estado; el aviso viaja también en memoria.
    handOffLoginState(state ?? null);
    authStore.getState().logout();
    navigate('/login', { replace: true, state, flushSync: true });
  }, [navigate]);

  const renew = useCallback(async (): Promise<RefreshOutcome> => {
    const outcome = await refreshSession();
    if (outcome === 'ended') endSession(capped.current ? 'max' : 'idle');
    else if (outcome === 'unavailable') lastFailure.current = Date.now();
    return outcome;
  }, [endSession]);

  /** Renew when the token is old enough; network failures wait for a later activity. */
  const maybeRenew = useCallback(() => {
    const current = authStore.getState().token;
    if (!authStore.getState().isAuthenticated || !hasSessionClaims(current)) return;
    const issued = tokenIssuedAt(current);
    if (issued !== null && serverNow() - issued < RENEW_AFTER_MS) return;
    if (Date.now() - lastFailure.current < RETRY_AFTER_FAILURE_MS) return;
    void renew();
  }, [renew]);

  // Expiry timer and warning, re-evaluated on every token change (renewal included).
  useEffect(() => {
    if (!active) return;
    const expiresAt = tokenExpiresAt(token);
    if (expiresAt === null) return;
    const sid = getSessionId(token);
    const previous = lastExp.current;
    if (previous.token !== token) {
      capped.current = previous.sid === sid && previous.exp !== null && expiresAt <= previous.exp;
      lastExp.current = { sid, exp: expiresAt, token };
    }
    const issued = tokenIssuedAt(token);
    const canWarn = issued === null || expiresAt - issued > MIN_LIFETIME_FOR_WARNING_MS;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const evaluate = () => {
      clearTimeout(timer);
      const now = serverNow();
      if (now >= expiresAt) { endSession(capped.current ? 'max' : 'idle'); return; }
      const warnAt = expiresAt - WARNING_BEFORE_MS;
      if (canWarn && now >= warnAt) {
        setWarning(true);
        timer = setTimeout(evaluate, expiresAt - now);
      } else {
        setWarning(false);
        setRenewFailed(false);
        timer = setTimeout(evaluate, (canWarn ? warnAt : expiresAt) - now);
      }
    };
    evaluate();

    // A sleeping laptop freezes timers: re-check when the tab wakes up.
    const onWake = () => { if (document.visibilityState !== 'hidden') evaluate(); };
    document.addEventListener('visibilitychange', onWake);
    window.addEventListener('focus', onWake);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onWake);
      window.removeEventListener('focus', onWake);
    };
  }, [active, token, endSession]);

  // Real user input (not background polling) keeps the session alive.
  useEffect(() => {
    if (!active) return;
    const onActivity = () => {
      const now = Date.now();
      if (now - lastActivityWrite.current >= ACTIVITY_THROTTLE_MS) {
        lastActivityWrite.current = now;
        recordActivity(now);
      }
      maybeRenew();
    };
    const onVisible = () => {
      if (document.visibilityState === 'hidden') return;
      lastActivityWrite.current = Date.now();
      recordActivity();
      maybeRenew();
    };
    ACTIVITY_EVENTS.forEach((name) => window.addEventListener(name, onActivity, { capture: true, passive: true }));
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      ACTIVITY_EVENTS.forEach((name) => window.removeEventListener(name, onActivity, { capture: true }));
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [active, maybeRenew]);

  const keepAlive = async () => {
    setRenewing(true);
    setRenewFailed(false);
    const outcome = await renew();
    setRenewing(false);
    if (outcome === 'unavailable') setRenewFailed(true);
  };

  return (
    <Modal
      isOpen={active && warning}
      onClose={() => { void keepAlive(); }}
      title="Tu sesión está por cerrarse por inactividad."
      size="sm"
      layer="global"
      showCloseButton={false}
      initialFocusRef={continueButton}
      footer={(
        <FormActions>
          <button ref={continueButton} type="button" className={btnPrimary} onClick={() => { void keepAlive(); }} disabled={renewing}>
            {renewing ? 'Renovando…' : 'Seguir conectado'}
          </button>
        </FormActions>
      )}
    >
      <p className="text-[14px] leading-relaxed text-text-2">
        Por seguridad cerramos la sesión cuando no hay actividad. Seguí conectado para continuar donde estabas.
      </p>
      {renewFailed && (
        <p role="alert" className="mt-3 text-[13px] text-danger-fg">
          No pudimos renovar tu sesión. Revisá tu conexión e intentá de nuevo.
        </p>
      )}
    </Modal>
  );
};
