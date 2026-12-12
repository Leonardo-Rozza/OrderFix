import { useForm } from 'react-hook-form';
import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useLocation, useNavigate } from 'react-router';
import { useLoginMutation } from '../api/mutations/auth.mutations';
import { useAuth } from '../store/auth.store';
import { clearLoginHandoff, peekLoginHandoff } from '../store/loginHandoff';
import { AuthAside } from '../components/AuthAside';
import { Logo } from '../components/Logo';
import { PasswordInput } from '../components/PasswordInput';
import { useRetryAfter } from '../hooks/useRetryAfter';
import { LegalFooterLinks } from '../components/LegalLinks';

const loginSchema = z.object({
  email: z.string().trim().min(1, 'El email es requerido').email('Email inválido'),
  password: z.string().min(1, 'La contraseña es requerida'),
});

type LoginFormData = z.infer<typeof loginSchema>;

const fieldClass =
  'min-h-11 w-full rounded-md border border-border-strong bg-surface px-3.5 py-3 text-base text-text outline-none transition placeholder:text-text-3 focus:border-primary focus:ring-[3px] focus:ring-[var(--ring)] sm:text-[14.5px]';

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

  useEffect(() => clearLoginHandoff(), []);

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
      retryAfter.startRetryAfter(error);
    }
  };

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <AuthAside />

      <div className="flex items-center justify-center bg-surface px-5 py-8 sm:px-6 sm:py-10">
        <div className="ofx-in w-full max-w-[392px]">
          <Logo size={38} className="mb-2" />

          <h1 className="mb-1.5 mt-[18px] text-[26px] font-extrabold tracking-tight">Iniciá sesión</h1>
          <p className="mb-6 text-[14.5px] text-text-2">Ingresá con tu cuenta del taller.</p>

          {notice && <p role="status" className="mb-5 rounded-lg bg-surface-2 p-3 text-sm leading-6 text-text-2">{notice}</p>}

          {expiredNotice && <p role="status" className="mb-5 rounded-lg bg-surface-2 p-3 text-sm leading-6 text-text-2">{expiredNotice}</p>}

          {accessDeactivated && <p role="status" className="mb-5 rounded-lg bg-surface-2 p-3 text-sm leading-6 text-text-2">
            Tu acceso fue desactivado. Tus sesiones anteriores ya no permiten ingresar.
          </p>}

          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <label htmlFor="login-email" className="mb-1.5 block text-[13px] font-bold">Email</label>
            <div className="relative mb-4">
              <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="var(--text-3)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="absolute left-3.5 top-3.5">
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <path d="m3 7 9 6 9-6" />
              </svg>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="tecnico@mitaller.com"
                {...register('email')}
                className={`${fieldClass} pl-11`}
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? 'login-email-error' : undefined}
              />
              {errors.email && <p id="login-email-error" role="alert" className="mt-1.5 text-[12.5px] text-danger-fg">{errors.email.message}</p>}
            </div>

            <label htmlFor="login-password" className="mb-1.5 block text-[13px] font-bold">Contraseña</label>
            <div className="relative mb-5">
              <PasswordInput
                id="login-password"
                autoComplete="current-password"
                placeholder="••••••"
                {...register('password')}
                className={fieldClass}
                aria-invalid={!!errors.password}
                aria-describedby={errors.password ? 'login-password-error' : undefined}
              />
              {errors.password && <p id="login-password-error" role="alert" className="mt-1.5 text-[12.5px] text-danger-fg">{errors.password.message}</p>}
              <div className="mt-2 text-right">
                <Link to="/olvide-password" className="text-[12.5px] font-bold text-primary hover:underline">
                  ¿Olvidaste tu contraseña?
                </Link>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting || retryAfter.isCoolingDown}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-primary py-3.5 text-[15px] font-bold text-primary-fg shadow-sm transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:opacity-60"
            >
              {retryAfter.isCoolingDown
                ? `Reintentá en ${retryAfter.secondsRemaining} s`
                : isSubmitting
                  ? 'Ingresando…'
                  : 'Ingresar'}
              {!isSubmitting && !retryAfter.isCoolingDown && (
                <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12h14m-6-6 6 6-6 6" />
                </svg>
              )}
            </button>
            {retryAfter.isCoolingDown && (
              <p role="status" aria-live="polite" className="mt-2 text-center text-[12.5px] font-semibold text-warning">
                Demasiados intentos. Esperá antes de volver a ingresar.
              </p>
            )}
          </form>

          <p className="mt-6 text-center text-[13px] text-text-3">
            ¿No tenés cuenta?{' '}
            <Link to="/register" className="font-bold text-primary">
              Creá tu taller
            </Link>
          </p>
          <LegalFooterLinks />
        </div>
      </div>
    </div>
  );
};
