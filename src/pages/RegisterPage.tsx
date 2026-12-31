import { useCallback, useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate } from 'react-router';
import { useRegisterMutation } from '../api/mutations/auth.mutations';
import { useAuth } from '../store/auth.store';
import { AuthLayout } from '../components/auth/AuthLayout';
import { authButton, authError, authEyebrow, authField, authFormStack, authLabel, authLead, authStack, authTitle } from '../components/auth/authClasses';
import { PasswordInput } from '../components/PasswordInput';
import { useRetryAfter } from '../hooks/useRetryAfter';
import { hasApiErrorCode } from '../api/errors';
import { documentSetKey, LEGAL_OUTDATED_CODE, legalPath } from '../api/legal';
import { useLegalDocumentsQuery } from '../api/queries/legal.queries';
import { MENSAJE_PASSWORD_LARGA, passwordFitsBytes } from '../utils/password';
import { GoogleSignInSection } from '../features/google-auth/GoogleSignInSection';
import { GoogleRegistrationStep } from '../features/google-auth/GoogleRegistrationStep';
import { useGoogleSignIn } from '../features/google-auth/useGoogleSignIn';
import type { GoogleSessionResponse } from '../features/google-auth/contract';
import { limpiarTexto, texto } from '../utils/texto';
import { MENSAJE_TELEFONO_INVALIDO, TELEFONO_MAX, esTelefonoValido } from '../utils/telefono';
import { TelefonoInput } from '../components/CampoFiltrado';

const registerSchema = z.object({
  nombreTaller: texto(120).min(1, 'El nombre del taller es requerido'),
  telefonoTaller: texto(TELEFONO_MAX).refine((valor) => valor === '' || esTelefonoValido(valor), MENSAJE_TELEFONO_INVALIDO).optional(),
  nombreAdmin: texto(50).min(1, 'Tu nombre es requerido'),
  email: z.string().overwrite(limpiarTexto).min(1, 'El email es requerido').email('Email inválido').max(254, 'Máximo 254 caracteres'),
  password: z.string().min(6, 'Mínimo 6 caracteres').refine(passwordFitsBytes, MENSAJE_PASSWORD_LARGA),
});

type RegisterFormData = z.infer<typeof registerSchema>;

const fieldClass = authField;
const labelClass = authLabel;
const errClass = authError;

export const RegisterPage = () => {
  const navigate = useNavigate();
  const { login } = useAuth();
  const registerMutation = useRegisterMutation();
  const retryAfter = useRetryAfter();
  const onGoogleSession = useCallback((res: GoogleSessionResponse) => {
    login(res.token, res.email, res.emailVerificado);
    navigate('/dashboard', { replace: true });
  }, [login, navigate]);
  const google = useGoogleSignIn(onGoogleSession);
  const legal = useLegalDocumentsQuery();
  const documents = legal.data ?? [];
  const consentRequired = documents.length > 0;
  const documentSet = documentSetKey(documents);
  // Bound to the exact versions shown: a background refetch with new ones unchecks the box.
  const [acceptedSet, setAcceptedSet] = useState<string | null>(null);
  const accepted = consentRequired && acceptedSet === documentSet;
  const [consentError, setConsentError] = useState<string | null>(null);
  const inFlight = useRef(false);
  const [sending, setSending] = useState(false);
  const { reset } = registerMutation;
  useEffect(() => () => reset(), [reset]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormData>({ resolver: zodResolver(registerSchema) });
  const busy = isSubmitting || sending;

  const onSubmit = async (data: RegisterFormData) => {
    if (inFlight.current || retryAfter.isCoolingDown || !legal.isSuccess) return;
    if (consentRequired && !accepted) {
      setConsentError('Tenés que aceptar los documentos para crear tu taller.');
      return;
    }
    setConsentError(null);
    inFlight.current = true;
    setSending(true);
    try {
      const registration = {
        nombreTaller: data.nombreTaller.trim(),
        nombreAdmin: data.nombreAdmin.trim(),
        email: data.email.trim(),
        password: data.password,
        telefonoTaller: data.telefonoTaller || undefined,
        ...(consentRequired ? { documentosAceptados: documents.map((document) => document.id) } : {}),
      };
      const res = await registerMutation.mutateAsync(registration);
      login(res.token, res.email, res.emailVerificado);
      navigate('/dashboard', { replace: true });
    } catch (error) {
      if (hasApiErrorCode(error, LEGAL_OUTDATED_CODE)) {
        // The documents changed under the user: they must read and accept the new ones.
        setAcceptedSet(null);
        setConsentError('Actualizamos los documentos legales. Revisalos y volvé a aceptarlos para continuar.');
        void legal.refetch();
      } else {
        retryAfter.startRetryAfter(error);
      }
    } finally {
      inFlight.current = false;
      setSending(false);
      registerMutation.reset();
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
    <AuthLayout title="Creá tu taller" variant="split">
      <div className={authStack}>
        <div className="flex flex-col gap-1.5">
          <span className={authEyebrow}>REGISTRO</span>
          <h1 className={authTitle}>Creá tu taller</h1>
          <p className={authLead}>Empezá gratis. 14 días de prueba, sin tarjeta.</p>
        </div>

          <GoogleSignInSection placement="before" onCredential={(c) => void google.submitCredential(c)}
            busy={google.busy || busy} notice={google.notice} />

          <form onSubmit={handleSubmit(onSubmit)} noValidate className={authFormStack}>
            <div>
              <label htmlFor="registro-taller" className={labelClass}>Nombre del taller</label>
              <input disabled={busy} id="registro-taller" placeholder="CelExpress" {...register('nombreTaller')} className={fieldClass} aria-invalid={!!errors.nombreTaller} aria-describedby={errors.nombreTaller ? 'registro-taller-error' : undefined} />
              {errors.nombreTaller && <p id="registro-taller-error" role="alert" className={errClass}>{errors.nombreTaller.message}</p>}
            </div>

            <div className="grid grid-cols-1 gap-4 short:gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="registro-nombre" className={labelClass}>Tu nombre</label>
                <input disabled={busy} id="registro-nombre" placeholder="Juan" {...register('nombreAdmin')} className={fieldClass} aria-invalid={!!errors.nombreAdmin} aria-describedby={errors.nombreAdmin ? 'registro-nombre-error' : undefined} />
                {errors.nombreAdmin && <p id="registro-nombre-error" role="alert" className={errClass}>{errors.nombreAdmin.message}</p>}
              </div>
              <div>
                <label htmlFor="registro-telefono" className={labelClass}>Teléfono <span className="font-normal text-text-3">(opcional)</span></label>
                <TelefonoInput disabled={busy} id="registro-telefono" maxLength={TELEFONO_MAX} autoComplete="tel" placeholder="11 3333 4444" {...register('telefonoTaller')} className={fieldClass} aria-invalid={!!errors.telefonoTaller} aria-describedby={errors.telefonoTaller ? 'registro-telefono-error' : undefined} />
                {errors.telefonoTaller && <p id="registro-telefono-error" role="alert" className={errClass}>{errors.telefonoTaller.message}</p>}
              </div>
            </div>

            <div className="space-y-5 short:grid short:grid-cols-2 short:gap-3 short:space-y-0">
            <div>
              <label htmlFor="registro-email" className={labelClass}>Email</label>
              <input disabled={busy} id="registro-email" type="email" autoComplete="email" placeholder="juan@celexpress.com" {...register('email')} className={fieldClass} aria-invalid={!!errors.email} aria-describedby={errors.email ? 'registro-email-error' : undefined} />
              {errors.email && <p id="registro-email-error" role="alert" className={errClass}>{errors.email.message}</p>}
            </div>

            <div>
              <label htmlFor="registro-password" className={labelClass}>Contraseña</label>
              <PasswordInput disabled={busy} id="registro-password" autoComplete="new-password" placeholder="Mínimo 6 caracteres" {...register('password')} className={fieldClass} aria-invalid={!!errors.password} aria-describedby={errors.password ? 'registro-password-error' : undefined} />
              {errors.password && <p id="registro-password-error" role="alert" className={errClass}>{errors.password.message}</p>}
            </div>
            </div>

            {legal.isPending && <p role="status" className="text-[13px] text-text-3">Cargando condiciones…</p>}
            {legal.isError && (
              <div role="alert" className="rounded-xl bg-danger-soft p-3 text-[13px] text-danger-fg">
                <p>No pudimos cargar los documentos legales, por eso no podemos crear tu taller todavía.</p>
                <button type="button" onClick={() => void legal.refetch()} disabled={legal.isFetching}
                  className="mt-2 min-h-11 rounded-btn border border-border-strong bg-surface px-4 text-[13px] font-bold text-text">
                  Reintentar
                </button>
              </div>
            )}
            {consentRequired && (
              <div>
                <div className="flex items-start gap-2.5">
                  <input id="registro-legal" type="checkbox" checked={accepted} disabled={busy}
                    onChange={(event) => { setAcceptedSet(event.target.checked ? documentSet : null); if (event.target.checked) setConsentError(null); }}
                    aria-invalid={!!consentError} aria-describedby={consentError ? 'registro-legal-error' : undefined}
                    className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--primary)]" />
                  <label htmlFor="registro-legal" className="text-[13.5px] leading-snug text-text-2">
                    Acepto {documents.map((document, index) => (
                      <span key={document.id}>
                        {index > 0 && ' y '}{document.tipo === 'TERMINOS' ? 'los ' : 'la '}
                        <a href={legalPath(document.tipo)} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary underline">{document.titulo}</a>
                      </span>
                    ))}.
                  </label>
                </div>
                {consentError && <p id="registro-legal-error" role="alert" className={errClass}>{consentError}</p>}
              </div>
            )}
            {!consentRequired && consentError && (
              // The backend requires consent but its documents could not be read: never fail silently.
              <p role="alert" className={errClass}>No pudimos cargar los documentos legales que hay que aceptar. Intentá de nuevo en unos minutos.</p>
            )}
            <button
              type="submit"
              disabled={busy || retryAfter.isCoolingDown || !legal.isSuccess}
              className={authButton}
            >
              {retryAfter.isCoolingDown
                ? `Reintentá en ${retryAfter.secondsRemaining} s`
                : busy
                  ? 'Creando taller…'
                  : 'Crear taller'}
            </button>
            {retryAfter.isCoolingDown && (
              <p role="status" aria-live="polite" className="text-center text-[12.5px] font-semibold text-warning">
                Esperá antes de volver a intentar. Tus datos se conservan en esta pantalla.
              </p>
            )}
          </form>

          <div className="h-px bg-border" />
          <p className="m-0 text-center text-sm text-text-2">
            ¿Ya tenés cuenta?{' '}
            <Link to="/login" className="font-bold">Iniciá sesión</Link>
          </p>
      </div>
    </AuthLayout>
  );
};
