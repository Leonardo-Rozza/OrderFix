import { isAxiosError } from 'axios';
import { create } from 'zustand';
import {
  photoErrorCode, PhotoIntentTerminalError, photoRetryAfterSeconds, preparePhotoAttempt, uploadPhotoAttempt,
  type PhotoAttempt, type PhotoRequirements, type PrivatePhoto, type SelectedPhoto,
} from '../api/repairPhotos';
import { authStore } from '../store/auth.store';
import { sessionKey } from '../utils/jwt';
import { showSuccess } from '../utils/toast';

/**
 * Fotos ya confirmadas que se guardan solas mientras la persona sigue trabajando. Viven fuera de las pantallas: cambiar
 * de página no las corta. Solo están en memoria, así que se pierden si se cierra OrdenFix antes de que terminen.
 */
export interface QueuedPhoto extends SelectedPhoto {
  id: string;
  repairId: number;
  /** Por qué no se pudo guardar; `null` mientras se guarda o espera su turno. */
  error: string | null;
}
interface Job {
  requirements: PhotoRequirements;
  attempt?: PhotoAttempt;
  retries: number;
  /** Se cortó por la conexión o el servidor: puede seguir sola más tarde. */
  resumable: boolean;
}

/** Esperas entre reintentos automáticos antes de darla por fallida. */
const WAITS_MS = [2_000, 8_000, 20_000];

export const usePhotoQueue = create<{ photos: QueuedPhoto[] }>(() => ({ photos: [] }));
const jobs = new Map<string, Job>();
const listeners = new Set<(photo: QueuedPhoto, saved: PrivatePhoto) => void>();
let worker: AbortController | null = null;

const all = () => usePhotoQueue.getState().photos;
const setError = (id: string, error: string | null) =>
  usePhotoQueue.setState({ photos: all().map((photo) => (photo.id === id ? { ...photo, error } : photo)) });
const remove = (gone: (photo: QueuedPhoto) => boolean) => {
  all().filter(gone).forEach(({ id }) => jobs.delete(id));
  usePhotoQueue.setState({ photos: all().filter((photo) => !gone(photo)) });
};

const isTemporary = (failure: unknown) => {
  if (!isAxiosError(failure)) return false;
  const status = failure.response?.status;
  return status === undefined || status === 408 || status === 429 || status >= 500
    || photoErrorCode(failure) === 'OPERACION_EN_PROGRESO';
};
const messageFor = (failure: unknown) => {
  if (isTemporary(failure)) return 'Revisá la conexión: cuando vuelva, seguimos solos.';
  switch (photoErrorCode(failure)) {
    case 'FOTO_LIMITE_ALCANZADO': return 'Esta reparación llegó al límite de fotos: eliminá alguna y reintentá.';
    case 'FOTO_INVALIDA': return 'No pudimos leer la imagen: descartala y sacala de nuevo.';
    case 'REPARACION_CERRADA': return 'La reparación se cerró antes de que terminaran de guardarse.';
    // Cambió el texto que se confirma: hace falta la confirmación nueva.
    case 'ATESTACION_REQUERIDA': return 'Falta confirmar la autorización: descartala y volvé a agregarla.';
    default: return 'Reintentá en un momento.';
  }
};

const pause = (ms: number, signal: AbortSignal) => new Promise<void>((resolve) => {
  const timer = window.setTimeout(resolve, ms);
  signal.addEventListener('abort', () => { window.clearTimeout(timer); resolve(); }, { once: true });
});

const save = async (photo: QueuedPhoto, signal: AbortSignal) => {
  const job = jobs.get(photo.id)!;
  try {
    // El mismo intento sirve para todos los reintentos: así una respuesta perdida no duplica la foto.
    job.attempt ??= await preparePhotoAttempt(photo, job.requirements);
    signal.throwIfAborted();
    const saved = await uploadPhotoAttempt(photo.repairId, job.attempt, signal);
    signal.throwIfAborted();
    remove(({ id }) => id === photo.id);
    listeners.forEach((listener) => listener(photo, saved));
    if (!all().some(({ repairId }) => repairId === photo.repairId)) showSuccess('Fotos guardadas');
  } catch (failure) {
    signal.throwIfAborted();
    job.resumable = isTemporary(failure);
    if (job.resumable && job.retries < WAITS_MS.length) {
      await pause(Math.max(WAITS_MS[job.retries++], photoRetryAfterSeconds(failure) * 1000), signal);
      return;
    }
    const code = photoErrorCode(failure);
    if (failure instanceof PhotoIntentTerminalError || code === 'INTENCION_FOTO_EXPIRADA' || code === 'IDEMPOTENCY_KEY_REUTILIZADA') {
      job.attempt = undefined;
    }
    setError(photo.id, messageFor(failure));
  }
};

/** De a una: el teléfono y el servidor trabajan con una sola imagen en memoria. */
const run = async () => {
  if (worker) return;
  const mine = new AbortController();
  worker = mine;
  try {
    for (let next = all().find(({ error }) => !error); next; next = all().find(({ error }) => !error)) {
      await save(next, mine.signal);
      mine.signal.throwIfAborted();
    }
  } catch (failure) {
    if (!mine.signal.aborted) throw failure;
  } finally {
    if (worker === mine) worker = null;
  }
};

const retry = (which: (photo: QueuedPhoto) => boolean) => {
  for (const photo of all()) {
    if (!photo.error || !which(photo)) continue;
    jobs.get(photo.id)!.retries = 0;
    setError(photo.id, null);
  }
  void run();
};

export const queuePhotos = (repairId: number, photos: SelectedPhoto[], requirements: PhotoRequirements) => {
  const added = photos.map((photo): QueuedPhoto => ({ ...photo, id: crypto.randomUUID(), repairId, error: null }));
  added.forEach(({ id }) => jobs.set(id, { requirements, retries: 0, resumable: false }));
  usePhotoQueue.setState({ photos: [...all(), ...added] });
  void run();
};
export const retryFailedPhotos = (repairId: number) => retry((photo) => photo.repairId === repairId);
export const discardFailedPhotos = (repairId: number) => remove((photo) => photo.repairId === repairId && photo.error !== null);
export const onPhotoSaved = (listener: (photo: QueuedPhoto, saved: PrivatePhoto) => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
export const clearPhotoQueue = () => {
  worker?.abort();
  worker = null;
  remove(() => true);
};

const resume = () => {
  if (document.visibilityState === 'visible') retry(({ id }) => jobs.get(id)!.resumable);
};
window.addEventListener('online', resume);
document.addEventListener('visibilitychange', resume);
window.addEventListener('beforeunload', (event) => { if (all().length > 0) event.preventDefault(); });
// Son fotos de un taller: no sobreviven a la sesión que las eligió. Renovar el token no es cambiar de sesión.
authStore.subscribe((state, previous) => {
  if (sessionKey(state.token) !== sessionKey(previous.token)) clearPhotoQueue();
});
