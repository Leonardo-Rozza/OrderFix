import { useCallback, useEffect, useRef, useState } from 'react';
import { authGoogleButton } from '../../components/auth/authClasses';
import { btnGhost } from '../../components/ui';
import { useGoogleAuthEnabled } from './availability';
import {
  GoogleIdentityError, loadGoogleIdentity, requestGoogleAccessToken,
  type GoogleAccountsOAuth2, type GoogleTokenFailure,
} from './googleIdentity';

interface Props {
  /** Receives the Google access token once the person picked an account. */
  onCredential: (accessToken: string) => void;
  /** Blocks the button while a request is in flight. */
  disabled?: boolean;
  /** `auth` matches the sign-in and sign-up controls (always dark); `app` is the outline button of in-app dialogs. */
  variant?: 'auth' | 'app';
  label?: string;
}

type Status = 'loading' | 'ready' | 'blocked' | 'timeout';

const FAILURE_TEXT: Record<'blocked' | 'timeout', string> = {
  blocked: 'No pudimos cargar el acceso con Google. Puede ser tu conexión o un bloqueador de anuncios.',
  timeout: 'Google tardó demasiado en responder. Revisá tu conexión.',
};

const POPUP_BLOCKED_TEXT = 'Tu navegador bloqueó la ventana de Google. Permití las ventanas emergentes para este sitio y probá de nuevo.';
const GENERIC_FAILURE_TEXT = 'No pudimos entrar con Google. Probá de nuevo en un momento.';

const REQUEST_MESSAGE: Record<GoogleTokenFailure, string | null> = {
  // Closing the popup is the person changing their mind: nothing to explain.
  cancelled: null,
  popup_blocked: POPUP_BLOCKED_TEXT,
  failed: GENERIC_FAILURE_TEXT,
};

/** The official Google "G", with its own colours and no frame around it. */
const GoogleLogo = () => (
  <svg aria-hidden="true" focusable="false" viewBox="0 0 48 48" width="20" height="20" className="shrink-0">
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
  </svg>
);

/**
 * Our own "Continuar con Google" button. It preloads Google's script so the click can open the
 * account popup synchronously (browsers only allow popups inside the click). Renders nothing
 * when Google sign-in is switched off.
 */
export const GoogleSignInButton = ({ onCredential, disabled = false, variant = 'app', label }: Props) => {
  const enabled = useGoogleAuthEnabled();
  const [status, setStatus] = useState<Status>('loading');
  const [attempt, setAttempt] = useState(0);
  const [requesting, setRequesting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const api = useRef<GoogleAccountsOAuth2 | null>(null);
  const mounted = useRef(true);
  // What Google calls back is always the latest props.
  const latest = useRef({ onCredential, disabled });
  useEffect(() => { latest.current = { onCredential, disabled }; });
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    loadGoogleIdentity()
      .then((loaded) => { if (!cancelled) { api.current = loaded; setStatus('ready'); } })
      .catch((error: unknown) => {
        if (!cancelled) setStatus(error instanceof GoogleIdentityError ? error.reason : 'blocked');
      });
    return () => { cancelled = true; };
  }, [enabled, attempt]);

  const open = useCallback(() => {
    if (!api.current) return;
    setMessage(null);
    setRequesting(true);
    requestGoogleAccessToken(api.current, {
      onToken: (accessToken) => {
        if (!mounted.current) return;
        setRequesting(false);
        if (!latest.current.disabled) latest.current.onCredential(accessToken);
      },
      onFailure: (failure) => {
        if (!mounted.current) return;
        setRequesting(false);
        setMessage(REQUEST_MESSAGE[failure]);
      },
    });
  }, []);

  if (!enabled) return null;
  if (status === 'blocked' || status === 'timeout') {
    return (
      <div role="alert" className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-3 text-[13px] leading-snug text-text-2">
        <p className="m-0">{FAILURE_TEXT[status]}</p>
        <button type="button" onClick={() => { setStatus('loading'); setAttempt((n) => n + 1); }}
          className="min-h-11 self-start rounded-btn border border-border-strong px-4 text-[13px] font-bold text-text">
          Reintentar
        </button>
      </div>
    );
  }

  const loading = status === 'loading';
  const defaultLabel = variant === 'auth' ? 'Continuar con Google' : 'Confirmar con Google';
  const text = loading ? 'Cargando Google…' : requesting ? 'Conectando con Google…' : (label ?? defaultLabel);
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        data-testid="google-button"
        onClick={open}
        disabled={loading || requesting || disabled}
        aria-busy={requesting || loading}
        className={variant === 'auth' ? authGoogleButton : `${btnGhost} w-full`}
      >
        <GoogleLogo />
        {text}
      </button>
      {message && <p role="alert" className="m-0 text-[12.5px] text-danger-fg">{message}</p>}
    </div>
  );
};
