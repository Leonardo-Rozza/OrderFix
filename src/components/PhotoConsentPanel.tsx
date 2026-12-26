import { useEffect, useState } from 'react';
import { getPhotoRequirements, type PhotoRequirements, type SelectedPhoto } from '../api/repairPhotos';
import { queuePhotos } from '../lib/photoQueue';
import { btnGhost, btnPrimary } from './ui';

interface Props {
  repairId: number;
  photos: SelectedPhoto[];
  /** Las fotos ya quedaron en la fila: se guardan solas y no hay nada que esperar. */
  onDone: () => void;
  /** Encabezado; `null` lo oculta. */
  intro?: string | null;
}

/** La autorización del cliente es el único paso que necesita a la persona. */
export const PhotoConsentPanel = ({
  repairId, photos, onDone,
  intro = 'La reparación ya está guardada. Falta confirmar las fotos.',
}: Props) => {
  const [requirements, setRequirements] = useState<PhotoRequirements | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    getPhotoRequirements(repairId, request.signal).then((value) => {
      if (!request.signal.aborted) setRequirements(value);
    }).catch(() => { if (!request.signal.aborted) setFailed(true); });
    return () => request.abort();
  }, [repairId, attempt]);

  const retry = () => {
    setFailed(false);
    setAttempt((value) => value + 1);
  };
  const save = () => {
    if (!requirements || !confirmed) return;
    queuePhotos(repairId, photos, requirements);
    onDone();
  };

  return (
    <section aria-label="Confirmar fotos privadas" className="min-w-0 space-y-4">
      {intro && <p className="font-semibold">{intro}</p>}
      {failed && <>
        <p role="alert" className="text-sm text-danger">
          La carga de fotos privadas no está disponible. No se enviaron archivos; la reparación se conserva.
        </p>
        <button type="button" className={btnGhost} onClick={retry}>Reintentar carga de fotos</button>
      </>}
      {requirements && <>
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input type="checkbox" className="h-5 w-5 shrink-0" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
          <span>{requirements.atestacionTexto}</span>
        </label>
        <button type="button" className={btnPrimary} onClick={save} disabled={!confirmed}>Confirmar y guardar fotos</button>
        {!confirmed && <p className="text-sm text-text-3">Tildá la confirmación para guardar.</p>}
      </>}
    </section>
  );
};
