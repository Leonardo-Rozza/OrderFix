import { useEffect, useId, useRef, useState } from 'react';
import type { PrivatePhoto } from '../api/repairPhotos';
import { formatDateTime } from '../utils/format';
import { BlobImage } from './BlobImage';
import { FormActions, Modal } from './Modal';
import { btnDanger, btnGhost } from './ui';

interface Props {
  /** Fotos del mismo momento que la abierta. */
  photos: PrivatePhoto[];
  index: number;
  groupTitle: string;
  bytes: Blob | 'error' | undefined;
  /** Motivo por el que no se puede eliminar; `null` si se puede. */
  blockedReason: string | null;
  onShow: (index: number) => void;
  onRetry: () => void;
  onDelete: (signal: AbortSignal) => Promise<void>;
  onClose: () => void;
}

export const PhotoViewer = ({ photos, index, groupTitle, bytes, blockedReason, onShow, onRetry, onDelete, onClose }: Props) => {
  const photo = photos[index];
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState(false);
  const request = useRef<AbortController | null>(null);
  const reasonId = useId();
  useEffect(() => () => request.current?.abort(), []);

  const show = (next: number) => {
    if (deleting) return;
    setConfirming(false);
    setError(false);
    onShow((next + photos.length) % photos.length);
  };
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (photos.length < 2 || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
      event.preventDefault();
      show(index + (event.key === 'ArrowLeft' ? -1 : 1));
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  });

  const remove = async () => {
    if (deleting) return;
    setDeleting(true);
    setError(false);
    const controller = new AbortController();
    request.current = controller;
    try {
      await onDelete(controller.signal);
      if (!controller.signal.aborted) setConfirming(false);
    } catch {
      if (!controller.signal.aborted) setError(true);
    } finally {
      if (!controller.signal.aborted) setDeleting(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={`${groupTitle} · foto ${index + 1} de ${photos.length}`}
      size="lg"
      preventClose={deleting}
      footer={confirming ? (
        <FormActions>
          <button type="button" className={btnGhost} disabled={deleting} onClick={() => setConfirming(false)}>Conservar foto</button>
          <button type="button" className={btnDanger} disabled={deleting} onClick={() => void remove()}>
            {deleting ? 'Eliminando…' : 'Sí, eliminar foto'}
          </button>
        </FormActions>
      ) : (
        <FormActions>
          <button type="button" className={`${btnDanger} ${blockedReason ? 'opacity-60' : ''}`}
            aria-disabled={blockedReason ? true : undefined} aria-describedby={blockedReason ? reasonId : undefined}
            onClick={() => { if (!blockedReason) setConfirming(true); }}>Eliminar foto</button>
        </FormActions>
      )}
    >
      <div className="min-w-0 space-y-3">
        {bytes instanceof Blob ? (
          <BlobImage blob={bytes} alt={`Foto de ${groupTitle.toLowerCase()}`} className="max-h-[60vh] w-full rounded-lg object-contain" />
        ) : bytes === 'error' ? <div className="space-y-2">
          <p role="alert" className="text-sm text-danger">No pudimos leer esta foto.</p>
          <button type="button" className={btnGhost} onClick={onRetry}>Reintentar lectura</button>
        </div> : <p role="status">Cargando foto…</p>}
        {photos.length > 1 && !confirming && (
          <div className="flex gap-2 [&>*]:min-h-11 [&>*]:flex-1">
            <button type="button" className={btnGhost} disabled={deleting} onClick={() => show(index - 1)}>Anterior</button>
            <button type="button" className={btnGhost} disabled={deleting} onClick={() => show(index + 1)}>Siguiente</button>
          </div>
        )}
        <p className="text-sm text-text-2">Guardada el {formatDateTime(photo.createdAt)}</p>
        {blockedReason && <p id={reasonId} className="text-sm text-text-3">{blockedReason}</p>}
        {confirming && <p className="text-sm font-semibold">¿Eliminar esta foto? No se puede deshacer.</p>}
        {error && <p role="alert" className="text-sm text-danger">No se confirmó el borrado. La foto sigue guardada; podés volver a intentar.</p>}
      </div>
    </Modal>
  );
};
