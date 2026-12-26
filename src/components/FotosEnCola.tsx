import { useState } from 'react';
import { discardFailedPhotos, retryFailedPhotos, type QueuedPhoto } from '../lib/photoQueue';
import { BlobImage } from './BlobImage';
import { DiscardChangesDialog } from './DiscardChangesDialog';
import { btnGhost } from './ui';

/** Miniaturas de lo que todavía no confirmó el servidor: se ven enseguida y dicen la verdad a quien no las ve. */
export const MiniaturasEnCola = ({ photos, verb }: { photos: QueuedPhoto[]; verb: string }) => photos.map((photo) => (
  <BlobImage key={photo.id} blob={photo.file} alt={`Foto de ${verb}, ${photo.error ? 'sin guardar' : 'guardándose'}`}
    className={`h-24 w-24 shrink-0 rounded-lg border object-cover ${photo.error ? 'border-danger opacity-60' : 'border-border'}`} />
));

/** Qué pasa con las fotos que se están guardando detrás y cómo resolver las que fallaron. */
export const EstadoDeLaCola = ({ repairId, photos }: { repairId: number; photos: QueuedPhoto[] }) => {
  const [confirming, setConfirming] = useState(false);
  const failed = photos.filter(({ error }) => error);
  const saving = failed.length < photos.length;
  return (
    <>
      {saving && (
        <p role="status" className="text-sm text-text-2">
          Guardando las fotos. Podés seguir trabajando; no cierres OrdenFix hasta que terminen.
        </p>
      )}
      {failed.length > 0 && (
        <div className="space-y-2">
          <p role="alert" className="text-sm text-danger">
            {failed.length === 1 ? 'No se guardó 1 foto.' : `No se guardaron ${failed.length} fotos.`}{' '}
            {[...new Set(failed.map(({ error }) => error))].join(' ')}
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btnGhost} onClick={() => retryFailedPhotos(repairId)}>Reintentar</button>
            <button type="button" className={btnGhost} onClick={() => setConfirming(true)}>Descartar</button>
          </div>
        </div>
      )}
      <DiscardChangesDialog
        isOpen={confirming}
        copy={{ title: '¿Descartar las fotos?', message: 'Las fotos que no se guardaron se pierden.', discardLabel: 'Descartar fotos' }}
        onContinueEditing={() => setConfirming(false)}
        onDiscardChanges={() => { setConfirming(false); discardFailedPhotos(repairId); }}
      />
    </>
  );
};
