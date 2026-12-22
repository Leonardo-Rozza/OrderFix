import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getPhotoRequirements, photoErrorCode, photoRetryAfterSeconds, PhotoIntentTerminalError, preparePhotoAttempt, uploadPhotoAttempt,
  type PhotoAttempt, type PhotoRequirements, type SelectedPhoto,
} from '../api/repairPhotos';
import { authStore } from '../store/auth.store';
import { sessionKey } from '../utils/jwt';
import { btnGhost, btnPrimary } from './ui';

interface Props {
  repairId: number;
  photos: SelectedPhoto[];
  onComplete: () => void;
  onBusyChange: (busy: boolean) => void;
  /** Se llama al empezar a guardar: desde ahí la selección no debe cambiar. */
  onStart?: () => void;
  /** Encabezado; `null` lo oculta. */
  intro?: string | null;
}

export const PhotoUploadPanel = ({
  repairId, photos, onComplete, onBusyChange, onStart,
  intro = 'La reparación ya está guardada. Falta confirmar y cargar las fotos.',
}: Props) => {
  // La sesión, no el token: una renovación no debe cortar una carga en curso.
  const session = authStore((state) => sessionKey(state.token));
  const [snapshot, setSnapshot] = useState<PhotoRequirements | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [confirmationLocked, setConfirmationLocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completed, setCompleted] = useState(0);
  const [retryAt, setRetryAt] = useState(0);
  const attempts = useRef(new Map<number, PhotoAttempt>());
  const controller = useRef<AbortController | null>(null);
  const active = useRef(false);
  const lock = useRef(false);
  const attempted = attempts.current.size > 0;

  const load = useCallback(async () => {
    controller.current?.abort();
    const request = new AbortController();
    controller.current = request;
    setSnapshot(null);
    setConfirmationLocked(false);
    setConfirmed(false);
    setError(null);
    try {
      const value = await getPhotoRequirements(repairId, request.signal);
      if (!request.signal.aborted) setSnapshot(value);
    } catch {
      if (!request.signal.aborted) setError('La carga de fotos privadas no está disponible. No se enviaron archivos nuevos; la reparación se conserva.');
    }
  }, [repairId]);

  useEffect(() => {
    active.current = true;
    const currentAttempts = attempts.current;
    currentAttempts.clear();
    void load();
    return () => {
      active.current = false;
      controller.current?.abort();
      currentAttempts.clear();
    };
  }, [load, session]);
  useEffect(() => {
    onBusyChange(busy);
    return () => onBusyChange(false);
  }, [busy, onBusyChange]);
  useEffect(() => {
    if (!retryAt) return;
    const timer = window.setTimeout(() => setRetryAt(0), Math.max(0, retryAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [retryAt]);

  const send = async () => {
    if (lock.current || !snapshot || !confirmed || retryAt) return;
    lock.current = true;
    onStart?.();
    setBusy(true);
    setConfirmationLocked(true);
    setError(null);
    const request = new AbortController();
    controller.current = request;
    let currentIndex = -1;
    try {
      for (let index = 0; index < photos.length; index++) {
        currentIndex = index;
        let attempt = attempts.current.get(index);
        if (!attempt) {
          attempt = await preparePhotoAttempt(photos[index], snapshot);
          request.signal.throwIfAborted();
          attempts.current.set(index, attempt);
        }
        await uploadPhotoAttempt(repairId, attempt, request.signal);
        request.signal.throwIfAborted();
        if (active.current) setCompleted(index + 1);
      }
      if (active.current) onComplete();
    } catch (failure) {
      if (request.signal.aborted || !active.current) return;
      const code = photoErrorCode(failure);
      if (failure instanceof PhotoIntentTerminalError || code === 'INTENCION_FOTO_EXPIRADA') {
        attempts.current.delete(currentIndex);
        await load();
        setError('La intención anterior terminó. La reparación y las fotos guardadas se conservan. Confirmá nuevamente la autorización para crear un intento nuevo solo para las fotos pendientes.');
      } else if (code === 'ATESTACION_REQUERIDA') {
        // Sólo descartar solicitudes que el servidor rechazó antes de crear una intención.
        for (const [index, attempt] of attempts.current) if (!attempt.intent) attempts.current.delete(index);
        await load();
        setError('Confirmá que el cliente autorizó registrar las fotos de su equipo para guardar esta reparación.');
      } else if (code === 'OPERACION_EN_PROGRESO') {
        setRetryAt(Date.now() + Math.max(1, photoRetryAfterSeconds(failure)) * 1000);
        setError('La operación sigue en curso. Esperá un momento y reintentá las fotos con el mismo intento.');
      } else if (code === 'FOTO_LIMITE_ALCANZADO') {
        setError('Esta reparación alcanzó el límite de fotos. Cerrá esta selección y eliminá una foto que ya no necesites antes de volver a cargar. La reparación se conserva.');
      } else if (code === 'FOTO_INVALIDA') {
        setError('No pudimos validar la imagen. La reparación se conserva; cerrá y elegí otra foto.');
      } else if (code === 'IDEMPOTENCY_KEY_REUTILIZADA') {
        setError('No se pudo reutilizar este intento. La reparación se conserva; cerrá y seleccioná las fotos nuevamente.');
      } else {
        setError('No se completó la carga de fotos. La reparación se conserva. Reintentar continúa sobre la misma reparación y las fotos ya guardadas no se duplican.');
      }
    } finally {
      lock.current = false;
      if (active.current) setBusy(false);
    }
  };

  return (
    <section aria-label="Confirmar fotos privadas" className="min-w-0 space-y-4">
      {intro && <p className="font-semibold">{intro}</p>}
      {(busy || attempted) && <p role="status" className="text-sm text-text-2">{completed} de {photos.length} fotos guardadas.</p>}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {!snapshot ? (
        <button type="button" className={btnGhost} disabled={busy} onClick={() => void load()}>Reintentar carga de fotos</button>
      ) : <>
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input type="checkbox" className="h-5 w-5 shrink-0" checked={confirmed} disabled={busy || confirmationLocked}
            onChange={(event) => setConfirmed(event.target.checked)} />
          <span>{snapshot.atestacionTexto}</span>
        </label>
        <button type="button" className={btnPrimary} onClick={() => void send()}
          disabled={busy || Boolean(retryAt) || !confirmed}>
          {busy ? 'Guardando fotos…' : attempted ? 'Reintentar fotos' : 'Confirmar y guardar fotos'}
        </button>
        {!busy && !confirmed && <p className="text-sm text-text-3">Tildá la confirmación para guardar.</p>}
        {!busy && confirmed && Boolean(retryAt) && <p className="text-sm text-text-3">Esperá un momento para reintentar.</p>}
      </>}
    </section>
  );
};
