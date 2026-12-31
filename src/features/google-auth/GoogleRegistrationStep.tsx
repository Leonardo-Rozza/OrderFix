import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { authButton, authError, authEyebrow, authField, authFormStack, authLabel, authLead, authNotice, authStack, authTitle } from '../../components/auth/authClasses';
import { useGoogleAuthMutation } from '../../api/mutations/googleAuth.mutations';
import { getApiErrorBody, hasApiErrorCode, mensajeDeCodigo } from '../../api/errors';
import { documentSetKey, LEGAL_OUTDATED_CODE, legalPath } from '../../api/legal';
import { useLegalDocumentsQuery } from '../../api/queries/legal.queries';
import { useRetryAfter } from '../../hooks/useRetryAfter';
import { showSuccess } from '../../utils/toast';
import { GOOGLE_ERROR_CODES, type GoogleSessionResponse } from './contract';
import { GoogleSignInButton } from './GoogleSignInButton';
import type { PendingGoogleRegistration } from './useGoogleSignIn';
import { texto } from '../../utils/texto';
import { MENSAJE_TELEFONO_INVALIDO, TELEFONO_MAX, esTelefonoValido } from '../../utils/telefono';
import { TelefonoInput } from '../../components/CampoFiltrado';

const stepSchema = z.object({
  nombreTaller: texto(120).min(1, 'El nombre del taller es requerido'),
  nombreAdmin: texto(50).min(1, 'Tu nombre es requerido'),
  telefonoTaller: texto(TELEFONO_MAX).refine((valor) => valor === '' || esTelefonoValido(valor), MENSAJE_TELEFONO_INVALIDO).optional(),
});
type StepData = z.infer<typeof stepSchema>;

interface Props {
  pending: PendingGoogleRegistration;
  onSession: (session: GoogleSessionResponse) => void;
  onCancel: () => void;
}

/** "Terminá de crear tu cuenta": last step of a sign-up that started with Google. */
export const GoogleRegistrationStep = ({ pending, onSession, onCancel }: Props) => {
  const mutation = useGoogleAuthMutation();
  const retryAfter = useRetryAfter();
  const legal = useLegalDocumentsQuery();
  const documents = legal.data ?? [];
  const consentRequired = documents.length > 0;
  const documentSet = documentSetKey(documents);
  const [acceptedSet, setAcceptedSet] = useState<string | null>(null);
  const accepted = consentRequired && acceptedSet === documentSet;
  const [consentError, setConsentError] = useState<string | null>(null);
  // The access token can be replaced when it expires, without losing what was typed.
  const [accessToken, setAccessToken] = useState(pending.accessToken);
  const [expired, setExpired] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const inFlight = useRef(false);
  const [sending, setSending] = useState(false);
  const { reset } = mutation;
  useEffect(() => () => reset(), [reset]);

  const { register, handleSubmit, formState: { errors } } = useForm<StepData>({
    resolver: zodResolver(stepSchema),
    defaultValues: { nombreAdmin: pending.nombreSugerido ?? '', nombreTaller: '', telefonoTaller: '' },
  });
  const busy = sending;

  const onSubmit = async (data: StepData) => {
    if (inFlight.current || retryAfter.isCoolingDown || !legal.isSuccess || expired) return;
    if (consentRequired && !accepted) {
      setConsentError('Tenés que aceptar los documentos para crear tu taller.');
      return;
    }
    setConsentError(null);
    setFailure(null);
    inFlight.current = true;
    setSending(true);
    try {
      const response = await mutation.mutateAsync({
        accessToken,
        nombreTaller: data.nombreTaller.trim(),
        nombreAdmin: data.nombreAdmin.trim(),
        telefonoTaller: data.telefonoTaller || undefined,
        ...(consentRequired ? { documentosAceptados: documents.map((document) => document.id) } : {}),
      });
      if (response.estado === 'SESION') {
        showSuccess('¡Taller creado! Bienvenido a OrdenFix');
        onSession(response);
      } else {
        setFailure('No pudimos crear tu taller. Probá de nuevo.');
      }
    } catch (error) {
      const code = getApiErrorBody(error)?.code;
      if (hasApiErrorCode(error, LEGAL_OUTDATED_CODE)) {
        setAcceptedSet(null);
        setConsentError('Actualizamos los documentos legales. Revisalos y volvé a aceptarlos para continuar.');
        void legal.refetch();
      } else if (code === GOOGLE_ERROR_CODES.invalidCredential) {
        setExpired(true);
      } else if (code === GOOGLE_ERROR_CODES.pendingInvitation || code === GOOGLE_ERROR_CODES.noResponse) {
        setFailure(mensajeDeCodigo(code) ?? null);
      } else {
        retryAfter.startRetryAfter(error);
      }
    } finally {
      inFlight.current = false;
      setSending(false);
      mutation.reset();
    }
  };

  return (
    <div className={authStack}>
      <div className="flex flex-col gap-1.5">
        <span className={authEyebrow}>REGISTRO</span>
        <h1 className={authTitle}>Terminá de crear tu cuenta</h1>
        <p className={authLead}>Entraste con Google. Faltan unos datos para armar tu taller.</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className={authFormStack} aria-busy={busy}>
        <div>
          <label htmlFor="google-email" className={authLabel}>Cuenta de Google</label>
          <input id="google-email" type="email" readOnly value={pending.email} className={`${authField} opacity-80`} />
        </div>
        <div>
          <label htmlFor="google-taller" className={authLabel}>Nombre del taller</label>
          <input id="google-taller" disabled={busy} placeholder="CelExpress" autoComplete="organization" {...register('nombreTaller')}
            className={authField} aria-invalid={!!errors.nombreTaller} aria-describedby={errors.nombreTaller ? 'google-taller-error' : undefined} />
          {errors.nombreTaller && <p id="google-taller-error" role="alert" className={authError}>{errors.nombreTaller.message}</p>}
        </div>
        <div className="grid grid-cols-1 gap-4 short:gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="google-nombre" className={authLabel}>Tu nombre</label>
            <input id="google-nombre" disabled={busy} autoComplete="name" {...register('nombreAdmin')} className={authField}
              aria-invalid={!!errors.nombreAdmin} aria-describedby={errors.nombreAdmin ? 'google-nombre-error' : undefined} />
            {errors.nombreAdmin && <p id="google-nombre-error" role="alert" className={authError}>{errors.nombreAdmin.message}</p>}
          </div>
          <div>
            <label htmlFor="google-telefono" className={authLabel}>Teléfono <span className="font-normal text-text-3">(opcional)</span></label>
            <TelefonoInput id="google-telefono" maxLength={TELEFONO_MAX} disabled={busy} autoComplete="tel" placeholder="11 3333 4444" {...register('telefonoTaller')}
              className={authField} aria-invalid={!!errors.telefonoTaller} aria-describedby={errors.telefonoTaller ? 'google-telefono-error' : undefined} />
            {errors.telefonoTaller && <p id="google-telefono-error" role="alert" className={authError}>{errors.telefonoTaller.message}</p>}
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
              <input id="google-legal" type="checkbox" checked={accepted} disabled={busy}
                onChange={(event) => { setAcceptedSet(event.target.checked ? documentSet : null); if (event.target.checked) setConsentError(null); }}
                aria-invalid={!!consentError} aria-describedby={consentError ? 'google-legal-error' : undefined}
                className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--primary)]" />
              <label htmlFor="google-legal" className="text-[13.5px] leading-snug text-text-2">
                Acepto {documents.map((document, index) => (
                  <span key={document.id}>
                    {index > 0 && ' y '}{document.tipo === 'TERMINOS' ? 'los ' : 'la '}
                    <a href={legalPath(document.tipo)} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary underline">{document.titulo}</a>
                  </span>
                ))}.
              </label>
            </div>
            {consentError && <p id="google-legal-error" role="alert" className={authError}>{consentError}</p>}
          </div>
        )}

        {failure && <p role="alert" className={authError}>{failure}</p>}
        {expired && (
          <div role="alert" className={`${authNotice} flex flex-col gap-3`}>
            <p className="m-0">Pasó mucho tiempo desde que elegiste tu cuenta. Tocá el botón de Google otra vez; lo que escribiste queda acá.</p>
            <GoogleSignInButton variant="auth" onCredential={(next) => { setAccessToken(next); setExpired(false); }} />
          </div>
        )}

        <button type="submit" disabled={busy || expired || retryAfter.isCoolingDown || !legal.isSuccess} className={authButton}>
          {retryAfter.isCoolingDown ? `Reintentá en ${retryAfter.secondsRemaining} s` : busy ? 'Creando taller…' : 'Crear taller'}
        </button>
        {retryAfter.isCoolingDown && (
          <p role="status" aria-live="polite" className="text-center text-[12.5px] font-semibold text-warning">
            Esperá antes de volver a intentar. Tus datos se conservan en esta pantalla.
          </p>
        )}
      </form>

      <div className="h-px bg-border" />
      <button type="button" onClick={onCancel} disabled={busy}
        className="min-h-11 text-center text-sm font-bold text-text-2 hover:underline">
        Usar otra cuenta
      </button>
    </div>
  );
};
