import { AxiosError, type AxiosResponse } from 'axios';
import { act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  PhotoIntentTerminalError, preparePhotoAttempt, uploadPhotoAttempt,
  type PhotoAttempt, type PhotoRequirements, type PrivatePhoto, type SelectedPhoto,
} from '../api/repairPhotos';
import { authStore } from '../store/auth.store';
import { showSuccess } from '../utils/toast';
import { clearPhotoQueue, discardFailedPhotos, onPhotoSaved, queuePhotos, retryFailedPhotos, usePhotoQueue } from './photoQueue';

vi.mock('../api/repairPhotos', async (original) => ({
  ...await original<typeof import('../api/repairPhotos')>(), preparePhotoAttempt: vi.fn(), uploadPhotoAttempt: vi.fn(),
}));
vi.mock('../utils/toast', () => ({ showSuccess: vi.fn() }));

const requirements: PhotoRequirements = { atestacionTexto: 'Autorizó', limites: { maxBytes: 8_000_000, mimeTypes: ['image/jpeg'] } };
const saved = { id: 'guardada' } as PrivatePhoto;
const pick = (name: string): SelectedPhoto => ({ file: new File(['a'], name, { type: 'image/jpeg' }), momento: 'INGRESO' });
const http = (status: number, code?: string) => new AxiosError('x', undefined, undefined, undefined, { status, data: { code }, headers: {} } as AxiosResponse);
const offline = () => new AxiosError('Network Error');
const photos = () => usePhotoQueue.getState().photos;
const flush = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));
/** The same session (`sid`) with a different token string, as a renewal leaves it. */
const token = (sid: string, iat: number) => `e30.${btoa(JSON.stringify({ sid, auth_time: 1, iat, exp: 4_000_000_000 }))}.firma`;

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetAllMocks();
  vi.mocked(preparePhotoAttempt).mockImplementation(async (photo) => ({ key: photo.file.name } as PhotoAttempt));
  vi.mocked(uploadPhotoAttempt).mockResolvedValue(saved);
});
afterEach(() => { clearPhotoQueue(); vi.useRealTimers(); });

describe('photoQueue', () => {
  it('guarda de a una, avisa cada foto guardada y dice una sola vez que terminó', async () => {
    const finish: Array<(photo: PrivatePhoto) => void> = [];
    vi.mocked(uploadPhotoAttempt).mockImplementation(() => new Promise((resolve) => { finish.push(resolve); }));
    const listener = vi.fn();
    const stop = onPhotoSaved(listener);
    queuePhotos(9, [pick('a'), pick('b')], requirements);
    expect(photos()).toHaveLength(2);
    await flush();
    expect(uploadPhotoAttempt).toHaveBeenCalledOnce();
    finish[0](saved);
    await flush();
    expect(photos().map(({ file }) => file.name)).toEqual(['b']);
    expect(showSuccess).not.toHaveBeenCalled();
    finish[1](saved);
    await flush();
    expect(photos()).toEqual([]);
    expect(listener.mock.calls.map(([photo, result]) => [photo.repairId, photo.file.name, result])).toEqual([[9, 'a', saved], [9, 'b', saved]]);
    expect(showSuccess).toHaveBeenCalledOnce();
    expect(showSuccess).toHaveBeenCalledWith('Fotos guardadas');
    stop();
  });

  it.each([['sin conexión', offline], ['503', () => http(503)], ['operación en curso', () => http(409, 'OPERACION_EN_PROGRESO')]])(
    'ante %s reintenta sola con el mismo intento, sin mostrar una falla', async (_caso, failure) => {
      vi.mocked(uploadPhotoAttempt).mockRejectedValueOnce(failure());
      queuePhotos(9, [pick('a')], requirements);
      await flush();
      expect(photos()[0].error).toBeNull();
      await flush(2_000);
      expect(photos()).toEqual([]);
      expect(preparePhotoAttempt).toHaveBeenCalledOnce();
      expect(vi.mocked(uploadPhotoAttempt).mock.calls[0][1]).toBe(vi.mocked(uploadPhotoAttempt).mock.calls[1][1]);
    });

  it('si la conexión no vuelve, lo dice y sigue sola cuando vuelve', async () => {
    vi.mocked(uploadPhotoAttempt).mockRejectedValue(offline());
    queuePhotos(9, [pick('a')], requirements);
    await flush(60_000);
    expect(photos()[0].error).toMatch(/conexión/);
    const calls = vi.mocked(uploadPhotoAttempt).mock.calls.length;
    await flush(600_000);
    expect(uploadPhotoAttempt).toHaveBeenCalledTimes(calls);

    vi.mocked(uploadPhotoAttempt).mockResolvedValue(saved);
    window.dispatchEvent(new Event('online'));
    await flush();
    expect(photos()).toEqual([]);
  });

  it.each([
    ['FOTO_LIMITE_ALCANZADO', 409, /límite de fotos/], ['FOTO_INVALIDA', 400, /no pudimos leer la imagen/i],
    ['REPARACION_CERRADA', 409, /se cerró/], ['ATESTACION_REQUERIDA', 400, /volvé a agregarla/],
  ])('%s no se reintenta sola, no frena a las demás y se puede descartar', async (code, status, message) => {
    vi.mocked(uploadPhotoAttempt).mockRejectedValueOnce(http(status, code));
    queuePhotos(9, [pick('mala'), pick('buena')], requirements);
    await flush(60_000);
    expect(uploadPhotoAttempt).toHaveBeenCalledTimes(2);
    expect(photos().map(({ file, error }) => [file.name, error])).toEqual([['mala', expect.stringMatching(message)]]);
    expect(showSuccess).not.toHaveBeenCalled();
    window.dispatchEvent(new Event('online'));
    await flush();
    expect(uploadPhotoAttempt).toHaveBeenCalledTimes(2);
    discardFailedPhotos(9);
    expect(photos()).toEqual([]);
  });

  it('una carga vencida empieza de cero recién cuando se pide', async () => {
    vi.mocked(uploadPhotoAttempt).mockRejectedValueOnce(new PhotoIntentTerminalError());
    queuePhotos(9, [pick('a')], requirements);
    await flush(60_000);
    expect(photos()[0].error).not.toBeNull();
    expect(preparePhotoAttempt).toHaveBeenCalledOnce();
    retryFailedPhotos(9);
    expect(photos()[0].error).toBeNull();
    await flush();
    expect(preparePhotoAttempt).toHaveBeenCalledTimes(2);
    expect(photos()).toEqual([]);
  });

  it('salir de la cuenta corta la carga y olvida las fotos; renovar el token no', async () => {
    let finish: (photo: PrivatePhoto) => void = () => undefined;
    vi.mocked(uploadPhotoAttempt).mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
    const listener = vi.fn();
    const stop = onPhotoSaved(listener);
    authStore.setState({ token: token('s1', 1) });
    queuePhotos(9, [pick('a')], requirements);
    await flush();
    const signal = vi.mocked(uploadPhotoAttempt).mock.calls[0][2];
    authStore.setState({ token: token('s1', 2) });
    expect(signal.aborted).toBe(false);
    authStore.setState({ token: null });
    expect(signal.aborted).toBe(true);
    expect(photos()).toEqual([]);
    finish(saved);
    await flush();
    expect(listener).not.toHaveBeenCalled();
    expect(showSuccess).not.toHaveBeenCalled();
    stop();
  });

  it('avisa antes de cerrar la página solo mientras quedan fotos sin guardar', async () => {
    const close = () => { const event = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(event); return event.defaultPrevented; };
    expect(close()).toBe(false);
    queuePhotos(9, [pick('a')], requirements);
    expect(close()).toBe(true);
    await flush();
    expect(close()).toBe(false);
  });
});
