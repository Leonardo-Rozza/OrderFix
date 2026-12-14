import { FormActions, Modal } from './Modal';
import { btnGhost, btnDanger, btnPrimary } from './ui';

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  /** 'primary' for non-destructive confirmations. Default: 'danger'. */
  tone?: 'danger' | 'primary';
  onConfirm: () => void;
  onClose: () => void;
}

/** Diálogo de confirmación para acciones destructivas. */
export const ConfirmDialog = ({
  isOpen,
  title,
  message,
  confirmLabel = 'Eliminar',
  cancelLabel = 'Cancelar',
  loading = false,
  tone = 'danger',
  onConfirm,
  onClose,
}: ConfirmDialogProps) => (
  <Modal
    isOpen={isOpen}
    onClose={onClose}
    title={title}
    size="sm"
    preventClose={loading}
    footer={(
      <FormActions>
        <button type="button" className={btnGhost} onClick={onClose} disabled={loading}>
          {cancelLabel}
        </button>
        <button type="button" className={tone === 'primary' ? btnPrimary : btnDanger} onClick={onConfirm} disabled={loading}>
          {loading ? 'Procesando…' : confirmLabel}
        </button>
      </FormActions>
    )}
  >
    <p className="text-[14px] leading-relaxed text-text-2">{message}</p>
  </Modal>
);
