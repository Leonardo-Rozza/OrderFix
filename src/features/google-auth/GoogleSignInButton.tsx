import { useCallback, useEffect, useRef, useState } from 'react';
import { useTheme } from '../../hooks/useTheme';
import { useGoogleAuthEnabled } from './availability';
import { clearGoogleHandler, GoogleIdentityError, renderGoogleButton } from './googleIdentity';

interface Props {
  context: 'signin' | 'signup' | 'use';
  onCredential: (credential: string) => void;
  /** Blocks the button while a request is in flight. */
  disabled?: boolean;
  /** Auth screens are always dark; in-app dialogs follow the app theme. */
  theme?: 'light' | 'dark';
}

type Status = 'loading' | 'ready' | 'blocked' | 'timeout';

const FAILURE_TEXT: Record<'blocked' | 'timeout', string> = {
  blocked: 'No pudimos cargar el acceso con Google. Puede ser tu conexión o un bloqueador de anuncios.',
  timeout: 'Google tardó demasiado en responder. Revisá tu conexión.',
};

/** Official Google button. Renders nothing when Google sign-in is switched off. */
export const GoogleSignInButton = ({ context, onCredential, disabled = false, theme }: Props) => {
  const enabled = useGoogleAuthEnabled();
  const appTheme = useTheme().theme;
  const effectiveTheme = theme ?? appTheme;
  const host = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [attempt, setAttempt] = useState(0);
  // The handler seen by Google is stable; what it calls is always the latest props.
  const latest = useRef({ onCredential, disabled });
  useEffect(() => { latest.current = { onCredential, disabled }; });
  const deliver = useCallback((credential: string) => {
    if (!latest.current.disabled) latest.current.onCredential(credential);
  }, []);

  useEffect(() => {
    const element = host.current;
    if (!enabled || !element) return;
    let cancelled = false;
    renderGoogleButton(element, { theme: effectiveTheme, context }, deliver)
      .then(() => { if (!cancelled) setStatus('ready'); })
      .catch((error: unknown) => {
        if (!cancelled) setStatus(error instanceof GoogleIdentityError ? error.reason : 'blocked');
      });
    return () => { cancelled = true; clearGoogleHandler(deliver); element.replaceChildren(); };
  }, [enabled, effectiveTheme, context, deliver, attempt]);

  if (!enabled) return null;
  const failed = status === 'blocked' || status === 'timeout';
  return (
    <div>
      <div
        ref={host}
        data-testid="google-button"
        inert={disabled}
        hidden={failed}
        className={`flex min-h-11 w-full items-center justify-center transition-opacity ${disabled ? 'opacity-60' : ''}`}
      />
      {status === 'loading' && (
        <p role="status" className="m-0 -mt-11 flex min-h-11 items-center justify-center text-[13px] text-text-3">Cargando Google…</p>
      )}
      {failed && (
        <div role="alert" className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-3 text-[13px] leading-snug text-text-2">
          <p className="m-0">{FAILURE_TEXT[status]}</p>
          <button type="button" onClick={() => { setStatus('loading'); setAttempt((n) => n + 1); }}
            className="min-h-11 self-start rounded-xl border border-border-strong px-4 text-[13px] font-bold text-text">
            Reintentar
          </button>
        </div>
      )}
    </div>
  );
};
