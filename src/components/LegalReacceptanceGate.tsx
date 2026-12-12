import { useContext, useState, type ReactNode } from 'react';
import { isAxiosError } from 'axios';
import { useQueryClient } from '@tanstack/react-query';
import { documentSetKey, LEGAL_OUTDATED_CODE, legalPath } from '../api/legal';
import { hasApiErrorCode } from '../api/errors';
import { useAcceptLegalMutation } from '../api/mutations/legal.mutations';
import { usePendingDocumentsQuery } from '../api/queries/legal.queries';
import { queryKeys } from '../api/queryKeys';
import { AccountProfileContext } from '../router/accountProfile';
import { useAuth } from '../store/auth.store';
import { Modal } from './Modal';
import { btnGhost, btnPrimary } from './ui';

/**
 * Blocks the operational area until the user accepts the documents published
 * after their registration. It fails open on purpose: restricted workshops
 * (the backend would answer 423), a failed or missing pending request (an older
 * backend) and a 423 never trap the user; account pages sit outside this gate.
 */
export const LegalReacceptanceGate = ({ children }: { children: ReactNode }) => {
  const profile = useContext(AccountProfileContext);
  const restricted = profile?.accesoTaller === 'RESTRICTED';
  const { logout } = useAuth();
  const client = useQueryClient();
  const pending = usePendingDocumentsQuery(!restricted);
  const accept = useAcceptLegalMutation();
  const [acceptedSet, setAcceptedSet] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [released, setReleased] = useState(false);

  const documents = pending.isSuccess ? pending.data : [];
  const documentSet = documentSetKey(documents);
  // Bound to the exact versions shown: a background refetch with new ones unchecks the box.
  const checked = acceptedSet === documentSet;
  if (restricted || released || documents.length === 0) return <>{children}</>;

  const submit = async () => {
    setMessage(null);
    try {
      await accept.mutateAsync(documents.map((document) => document.id));
      client.setQueryData(queryKeys.legal.pending, []);
    } catch (error) {
      if (hasApiErrorCode(error, LEGAL_OUTDATED_CODE)) {
        setAcceptedSet(null);
        setMessage('Actualizamos los documentos legales. Revisalos y volvé a aceptarlos para continuar.');
        await pending.refetch();
      } else if (isAxiosError(error) && error.response?.status === 423) {
        setReleased(true);
      } else {
        setMessage('No pudimos registrar tu aceptación. Revisá tu conexión e intentá de nuevo.');
      }
    }
  };

  return (
    <>
      {children}
      <Modal
        isOpen
        layer="global"
        size="md"
        title="Actualizamos nuestros documentos legales"
        showCloseButton={false}
        preventClose
        onClose={() => undefined}
        ariaDescribedBy="legal-gate-description"
        footer={(
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <button type="button" className={btnGhost} onClick={logout} disabled={accept.isPending}>Cerrar sesión</button>
            <button type="button" className={btnPrimary} onClick={() => void submit()} disabled={!checked || accept.isPending}>
              {accept.isPending ? 'Guardando…' : 'Aceptar y continuar'}
            </button>
          </div>
        )}
      >
        <div className="space-y-4">
          <p id="legal-gate-description" className="text-[14px] text-text-2">
            Para seguir usando OrdenFix necesitamos que leas y aceptes la versión vigente de:
          </p>
          <ul className="list-disc space-y-1 pl-6 text-[14px]">
            {documents.map((document) => (
              <li key={document.id}>
                <a href={legalPath(document.tipo)} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary underline">
                  {document.titulo}
                </a>
                <span className="text-text-3"> · versión {document.version}</span>
              </li>
            ))}
          </ul>
          <div className="flex items-start gap-2.5">
            <input id="legal-gate-check" type="checkbox" checked={checked} disabled={accept.isPending}
              onChange={(event) => setAcceptedSet(event.target.checked ? documentSet : null)} className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--primary)]" />
            <label htmlFor="legal-gate-check" className="text-[14px] leading-snug">
              Leí y acepto {documents.length > 1 ? 'estos documentos' : 'este documento'}.
            </label>
          </div>
          {message && <p role="alert" className="text-[13px] text-danger-fg">{message}</p>}
        </div>
      </Modal>
    </>
  );
};
