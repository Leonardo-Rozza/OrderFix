import { useEffect, useRef, useState } from 'react';
import { listPrivatePhotos } from '../../../api/repairPhotos';
import { AddPhotosDialog } from '../../../components/AddPhotosDialog';
import { usePhotoQueue } from '../../../lib/photoQueue';
import { authStore } from '../../../store/auth.store';
import { sessionKey } from '../../../utils/jwt';

interface Props {
  repairId: number;
  /** Se cerró o no correspondía ofrecerla. */
  onDone: () => void;
}

/**
 * Después de una entrega ya confirmada, ofrece guardar la foto de cómo salió el equipo.
 * No la ofrece si ya hay una, si no se puede saber o si hay otro diálogo abierto.
 */
export const DeliveryPhotoOffer = ({ repairId, onDone }: Props) => {
  const session = authStore((state) => sessionKey(state.token));
  const [openedIn] = useState(session);
  const [offering, setOffering] = useState(false);
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; });
  const stale = session !== openedIn;

  useEffect(() => {
    if (stale) {
      done.current();
      return;
    }
    const request = new AbortController();
    void listPrivatePhotos(repairId, request.signal).then((photos) => {
      if (request.signal.aborted) return;
      const waiting = usePhotoQueue.getState().photos.filter((photo) => photo.repairId === repairId);
      if ([...photos, ...waiting].some((photo) => photo.momento === 'POST_REPARACION')
        || document.querySelector('[role="dialog"][aria-modal="true"]')) done.current();
      else setOffering(true);
    }).catch(() => { if (!request.signal.aborted) done.current(); });
    return () => request.abort();
  }, [repairId, stale]);

  if (!offering || stale) return null;
  return (
    <AddPhotosDialog
      repairId={repairId}
      momento="POST_REPARACION"
      title="¿Guardás una foto de cómo se entregó?"
      description="Queda en la reparación por si hay un reclamo."
      closeLabel="Ahora no"
      onClose={onDone}
    />
  );
};
