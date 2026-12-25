import type { FormEventHandler, ReactNode } from 'react';
import { FormActions, Modal } from '../../../components/Modal';
import { UnsavedChangesGuard } from '../../../components/UnsavedChangesGuard';
import { btnDanger, btnGhost, btnPrimary } from '../../../components/ui';

interface Props {
  id: string;
  title: string;
  /** Qué hace el botón, y cómo se lee mientras se manda. */
  accion: string;
  enviando: string;
  peligro?: boolean;
  isDirty: boolean;
  isPending: boolean;
  onSubmit: FormEventHandler;
  onClose: () => void;
  /** Por qué no se guardó. */
  fallo?: string | null;
  children: ReactNode;
}

/** El marco de los formularios de caja: cuida lo escrito al salir y no se cierra mientras se manda. */
export const FormModal = ({ id, title, accion, enviando, peligro = false, isDirty, isPending, onSubmit, onClose, fallo, children }: Props) => (
  <UnsavedChangesGuard isOpen isDirty={isDirty} isBusy={isPending} onClose={onClose}>
    {({ requestClose, isSuspended }) => (
      <Modal
        isOpen
        onClose={requestClose}
        title={title}
        size="sm"
        preventClose={isPending}
        suspended={isSuspended}
        footer={(
          <FormActions>
            <button type="button" className={btnGhost} onClick={requestClose} disabled={isPending}>Cancelar</button>
            <button type="submit" form={id} className={peligro ? btnDanger : btnPrimary} disabled={isPending}>{isPending ? enviando : accion}</button>
          </FormActions>
        )}
      >
        <form id={id} noValidate aria-busy={isPending} onSubmit={onSubmit}>
          <fieldset disabled={isPending} className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0">
            {children}
            {fallo && <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2.5 text-[13px] font-semibold text-danger-fg">{fallo}</p>}
          </fieldset>
        </form>
      </Modal>
    )}
  </UnsavedChangesGuard>
);
