import { useForm } from 'react-hook-form';
import { useCallback, useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useLocation, useNavigate } from 'react-router';
import { useLoginMutation } from '../api/mutations/auth.mutations';
import { useAuth } from '../store/auth.store';
import { clearLoginHandoff, peekLoginHandoff } from '../store/loginHandoff';
import { clearLoginNotice, peekLoginNotice } from '../store/loginNotice';
import { hasApiErrorCode, MENSAJE_SOLO_TITULAR } from '../api/errors';
import { AuthLayout } from '../components/auth/AuthLayout';
import { authButton, authError, authEyebrow, authField, authLabel, authLead, authNotice, authStack, authTitle } from '../components/auth/authClasses';
import { PasswordInput } from '../components/PasswordInput';
import { useRetryAfter } from '../hooks/useRetryAfter';
import { ConsumerRightsLinks } from '../components/ConsumerRightsLinks';
import { LegalFooterLinks } from '../components/LegalLinks';
import { GoogleSignInSection } from '../features/google-auth/GoogleSignInSection';
import { GoogleRegistrationStep } from '../features/google-auth/GoogleRegistrationStep';
import { useGoogleSignIn } from '../features/google-auth/useGoogleSignIn';
import type { GoogleSessionResponse } from '../features/google-auth/contract';

const loginSchema = z.object({
  email: z.string().trim().min(1, 'El email es requerido').email('Email inválido'),
  password: z.string().min(1, 'La contraseña es requerida'),
});

type LoginFormData = z.infer<typeof loginSchema>;

const closureNotices = {
  CLOSED: 'El cierre fue confirmado. Iniciá sesión otra vez para consultar el estado actual del taller y las opciones disponibles.',
  RESTORED: 'La restauración fue confirmada. Iniciá sesión otra vez para consultar el estado actual del taller.',
  UNKNOWN: 'No pudimos confirmar el resultado de la operación. Iniciá sesión de nuevo para consultar el estado actual antes de volver a intentarlo.',
} as const;
type LoginEntryState = { workshopClosureNotice?: unknown; accessDeactivated?: unknown; sessionExpired?: unknown; from?: { pathname?: unknown } };
const closureNotice = (value: unknown): string | null =>
  value === 'CLOSED' || value === 'RESTORED' || value === 'UNKNOWN' ? closureNotices[value] : null;

const sessionNotices = {
  idle: 'Cerramos tu sesión por inactividad. Ingresá de nuevo.',
  max: 'Tu sesión venció. Ingresá de nuevo.',
} as const;
const sessionNotice = (value: unknown): string | null =>
  value === 'idle' || value === 'max' ? sessionNotices[value] : null;

export const LoginPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const loginMutation = useLoginMutation();
  const retryAfter = useRetryAfter();
  // Si el guard redirigió sin estado tras un logout, el handoff en memoria trae el aviso.
  const [entryState] = useState<LoginEntryState | null>(() => location.state ?? peekLoginHandoff());
  const [notice] = useState(() => closureNotice(entryState?.workshopClosureNotice));
  const expiredNotice = sessionNotice(entryState?.sessionExpired);
  const accessDeactivated = entryState?.accessDeactivated === true;
  const returnToClosure = entryState?.from?.pathname === '/cuenta/cierre';

  // El 403 de plan gratis cierra la sesión con recarga completa: el aviso viaja en sessionStorage.
  const [soloTitularStored] = useState(() => peekLoginNotice() === 'plan-free-solo-titular');
  const [soloTitularLogin, setSoloTitularLogin] = useState(false);

  const onGoogleSession = useCallback((res: GoogleSessionResponse) => {
    login(res.token, res.email, res.emailVerificado);
    navigate(returnToClosure ? '/cuenta/cierre' : '/dashboard', { replace: true });
  }, [login, navigate, returnToClosure]);
  const google = useGoogleSignIn(onGoogleSession);
  const soloTitular = soloTitularStored || soloTitularLogin || google.soloTitular;

  useEffect(() => clearLoginHandoff(), []);
  useEffect(() => clearLoginNotice(), []);

  useEffect(() => {
    if (entryState?.workshopClosureNotice === undefined && entryState?.sessionExpired === undefined) return;
    // El aviso vive en esta pantalla una vez; el historial sólo conserva la ruta
    // fija de regreso, nunca contraseñas, confirmaciones o un resultado supuesto.
    navigate(location.pathname, { replace: true,
      state: returnToClosure ? { from: { pathname: '/cuenta/cierre' } } : null });
  }, [entryState, location.pathname, navigate, returnToClosure]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormData>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (data: LoginFormData) => {
    try {
      const res = await loginMutation.mutateAsync(data);
      login(res.token, res.email, res.emailVerificado);
      navigate(returnToClosure ? '/cuenta/cierre' : '/dashboard', { replace: true });
    } catch (error) {
      setSoloTitularLogin(hasApiErrorCode(error, 'PLAN_FREE_SOLO_TITULAR'));
      retryAfter.startRetryAfter(error);
    }
  };

  if (google.pending) {
    return (
      <AuthLayout title="Terminá tu cuenta" variant="split">
        <GoogleRegistrationStep pending={google.pending} onSession={onGoogleSession} onCancel={google.clearPending} />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Iniciá sesión" variant="split">
      <div className={authStack}>
        <div className="flex flex-col gap-1.5">
          <span className={authEyebrow}>ACCESO</span>
          <h1 className={authTitle}>Iniciá sesión</h1>
          <p className={authLead}>Ingresá con tu cuenta del taller.</p>
        </div>

        {notice && <p role="status" className={authNotice}>{notice}</p>}
        {expiredNotice && <p role="status" className={authNotice}>{expiredNotice}</p>}
        {soloTitular && <p role="status" className={authNotice}>{MENSAJE_SOLO_TITULAR}</p>}
        {accessDeactivated && <p role="status" className={authNotice}>
          Tu acceso fue desactivado. Tus sesiones anteriores ya no permiten ingresar.
        </p>}

        <form onSubmit={handleSubmit(onSubmit)} noValidate className={authStack}>
          <div>
            <label htmlFor="login-email" className={authLabel}>Email</label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              placeholder="tecnico@mitaller.com"
              {...register('email')}
              className={authField}
              aria-invalid={!!errors.email}
              aria-describedby={errors.email ? 'login-email-error' : undefined}
            />
            {errors.email && <p id="login-email-error" role="alert" className={authError}>{errors.email.message}</p>}
          </div>

          <div>
            <div className="mb-2 flex items-baseline justify-between gap-3">
              <label htmlFor="login-password" className={`${authLabel} mb-0`}>Contraseña</label>
              <Link to="/olvide-password" className="text-[13px] font-semibold hover:underline">
                ¿Olvidaste tu contraseña?
              </Link>
            </div>
            <PasswordInput
              id="login-password"
              autoComplete="current-password"
              placeholder="••••••"
              {...register('password')}
              className={authField}
              aria-invalid={!!errors.password}
              aria-describedby={errors.password ? 'login-password-error' : undefined}
            />
            {errors.password && <p id="login-password-error" role="alert" className={authError}>{errors.password.message}</p>}
          </div>

          <button type="submit" disabled={isSubmitting || retryAfter.isCoolingDown} className={authButton}>
            {retryAfter.isCoolingDown
              ? `Reintentá en ${retryAfter.secondsRemaining} s`
              : isSubmitting
                ? 'Ingresando…'
                : 'Ingresar'}
            {!isSubmitting && !retryAfter.isCoolingDown && (
              <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14m-6-6 6 6-6 6" />
              </svg>
            )}
          </button>
          {retryAfter.isCoolingDown && (
            <p role="status" aria-live="polite" className="m-0 text-center text-[12.5px] font-semibold text-warning">
              Demasiados intentos. Esperá antes de volver a ingresar.
            </p>
          )}
        </form>

        <GoogleSignInSection placement="after" onCredential={(c) => void google.submitCredential(c)}
          busy={google.busy || isSubmitting} notice={google.notice} />

        <div className="h-px bg-border" />
        <p className="m-0 text-center text-sm text-text-2">
          ¿No tenés cuenta?{' '}
          <Link to="/register" className="font-bold">Creá tu taller</Link>
        </p>
        <LegalFooterLinks />
        <ConsumerRightsLinks look="text" className="-mt-2 short:mt-0" />
      </div>
    </AuthLayout>
  );
};
