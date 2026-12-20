import { useRef, useState, type FormEvent } from 'react';
import { FormField } from './FormField';
import { FormActions, Modal } from './Modal';
import { PasswordInput } from './PasswordInput';
import { btnGhost, btnPrimary } from './ui';
import { GoogleReauthField } from '../features/google-auth/GoogleReauthField';
import type { ReauthSecret } from '../features/google-auth/contract';

interface Props {
  title: string;
  confirmLabel: string;
  pending: boolean;
  message: string;
  retrySeconds: number;
  onClose: () => void;
  onConfirm: (secret: ReauthSecret) => void;
  /** The account has no password: confirm with Google instead. */
  google?: boolean;
}

/** Se monta por intento: cerrar o enviar descarta la contraseña escrita. */
export const ExportReauthForm = ({ title, confirmLabel, pending, message, retrySeconds, onClose, onConfirm, google = false }: Props) => {
  const [password, setPassword] = useState('');
  const [credential, setCredential] = useState('');
  const ready = google ? !!credential : !!password.trim() && password.length <= 100;
  const input = useRef<HTMLInputElement>(null);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (pending || retrySeconds > 0 || !ready) return;
    onConfirm(google ? { credencialGoogle: credential } : password);
    setPassword('');
    setCredential('');
  };
  return <Modal isOpen onClose={onClose} title={title} size="sm" preventClose={pending}
    initialFocusRef={input} ariaDescribedBy="export-reauth-description"
    footer={<FormActions>
      <button type="button" onClick={onClose} disabled={pending} className={btnGhost}>Volver</button>
      <button type="submit" form="export-reauth-form" className={btnPrimary}
        disabled={pending || retrySeconds > 0 || !ready}>
        {pending ? 'Confirmando…' : retrySeconds > 0 ? `Reintentá en ${retrySeconds} s` : confirmLabel}
      </button>
    </FormActions>}>
    <form id="export-reauth-form" noValidate onSubmit={submit} className="space-y-4" aria-busy={pending}>
      <p id="export-reauth-description" className="text-sm leading-6 text-text-2">
        {google
          ? 'Confirmá con tu cuenta de Google para proteger los datos del taller. Te lo pediremos nuevamente en cada descarga.'
          : 'Ingresá tu contraseña actual para proteger los datos del taller. Te la pediremos nuevamente en cada descarga.'}
      </p>
      {google
        ? <GoogleReauthField confirmed={!!credential} onCredential={setCredential} disabled={pending} />
        : <FormField label="Contraseña actual" htmlFor="export-password" required>
          <PasswordInput ref={input} id="export-password" name="passwordActual" autoComplete="current-password"
            value={password} onChange={(event) => setPassword(event.target.value)} maxLength={100} disabled={pending}
            aria-describedby={message ? 'export-confirmation-error' : undefined} />
        </FormField>}
      {message && <p id="export-confirmation-error" role="alert" className="text-sm leading-6 text-danger-fg">{message}</p>}
      {pending && <p role="status" className="text-sm text-text-2">Esperá la respuesta antes de continuar.</p>}
    </form>
  </Modal>;
};
