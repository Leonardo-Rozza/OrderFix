import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PhotoUploadPanel } from './PhotoUploadPanel';
import { authStore } from '../store/auth.store';
import {
  getPhotoRequirements, preparePhotoAttempt, uploadPhotoAttempt, PhotoIntentTerminalError,
  type PhotoAttempt, type PhotoRequirements, type PrivatePhoto,
} from '../api/repairPhotos';

vi.mock('../api/repairPhotos', async (original) => ({
  ...await original<typeof import('../api/repairPhotos')>(),
  getPhotoRequirements: vi.fn(), preparePhotoAttempt: vi.fn(), uploadPhotoAttempt: vi.fn(),
}));
const id = '00000000-0000-4000-8000-000000000001';
const snapshot: PhotoRequirements = {
  atestacionTexto: 'Confirmo que el cliente autorizó registrar fotos de su equipo.',
  limites: { maxBytes: 8_000_000, mimeTypes: ['image/jpeg', 'image/png'], maxFotos: 100 },
};
const file = new File(['a'], 'private-local.jpg', { type: 'image/jpeg' });
const photo: PrivatePhoto = { id, momento: 'INGRESO', mimeType: 'image/jpeg', bytes: 1, sha256: 'd'.repeat(64), createdAt: '2026-09-09T00:01:00Z' };
const photos = [{ file, momento: 'INGRESO' as const }];
const attempt = (key: string): PhotoAttempt => ({ key, file, payload: {
  nombre: file.name, mimeType: file.type, bytes: 1, sha256: 'd'.repeat(64), momento: 'INGRESO', atestacion: { confirmada: true },
} });
const attestation = /Confirmo que el cliente autorizó registrar fotos de su equipo/;
const confirm = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(await screen.findByRole('checkbox', { name: attestation }));
};
/** The same session (`sid`) with a different token string, as a renewal leaves it. */
const sessionToken = (sid: string, iat: number) => `e30.${btoa(JSON.stringify({ sid, auth_time: 1, iat, exp: 4_000_000_000 }))}.firma`;
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getPhotoRequirements).mockResolvedValue(snapshot);
  vi.mocked(preparePhotoAttempt).mockImplementation(async () => attempt(crypto.randomUUID()));
  vi.mocked(uploadPhotoAttempt).mockResolvedValue(photo);
});
afterEach(() => vi.useRealTimers());

describe('PhotoUploadPanel', () => {
  it('lee los límites sin transmitir nombre/archivo y requiere una única confirmación explícita', async () => {
    const user = userEvent.setup();
    const done = vi.fn();
    render(<PhotoUploadPanel repairId={9} photos={photos} onComplete={done} onBusyChange={vi.fn()} />);
    const submit = await screen.findByRole('button', { name: 'Confirmar y guardar fotos' });
    expect(submit).toBeDisabled();
    expect(screen.getByText('Tildá la confirmación para guardar.')).toBeVisible();
    expect(screen.getAllByRole('checkbox')).toHaveLength(1);
    expect(getPhotoRequirements).toHaveBeenCalledWith(9, expect.any(AbortSignal));
    expect(preparePhotoAttempt).not.toHaveBeenCalled();
    expect(uploadPhotoAttempt).not.toHaveBeenCalled();
    await user.click(screen.getByRole('checkbox', { name: attestation }));
    expect(submit).toBeEnabled();
    await user.click(submit);
    await waitFor(() => expect(done).toHaveBeenCalledOnce());
    expect(preparePhotoAttempt).toHaveBeenCalledWith(photos[0], snapshot);
    expect(localStorage.length).toBe(0);
  });
  it('backend deshabilitado no transmite archivos y explica que la reparación se conserva', async () => {
    vi.mocked(getPhotoRequirements).mockRejectedValue({ response: { status: 503, data: { code: 'FOTOS_PRIVADAS_NO_DISPONIBLES' } } });
    render(<PhotoUploadPanel repairId={9} photos={photos} onComplete={vi.fn()} onBusyChange={vi.fn()} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('la reparación se conserva');
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(preparePhotoAttempt).not.toHaveBeenCalled();
    expect(uploadPhotoAttempt).not.toHaveBeenCalled();
  });
  it('un error recuperable conserva exactamente el intento y bloquea la edición de la confirmación', async () => {
    const user = userEvent.setup();
    const done = vi.fn();
    vi.mocked(uploadPhotoAttempt).mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce(photo);
    render(<PhotoUploadPanel repairId={9} photos={photos} onComplete={done} onBusyChange={vi.fn()} />);
    await confirm(user);
    await user.click(screen.getByRole('button', { name: 'Confirmar y guardar fotos' }));
    await screen.findByText(/No se completó la carga/);
    expect(screen.getByRole('checkbox', { name: attestation })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Reintentar fotos' }));
    await waitFor(() => expect(done).toHaveBeenCalledOnce());
    expect(preparePhotoAttempt).toHaveBeenCalledOnce();
    expect(vi.mocked(uploadPhotoAttempt).mock.calls[0][1]).toBe(vi.mocked(uploadPhotoAttempt).mock.calls[1][1]);
  });
  it('renovar el token de la misma sesión no corta la carga ni pide confirmar de nuevo', async () => {
    const user = userEvent.setup();
    const done = vi.fn();
    let finish: (value: PrivatePhoto) => void = () => undefined;
    vi.mocked(uploadPhotoAttempt).mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
    authStore.setState({ token: sessionToken('s1', 1) });
    render(<PhotoUploadPanel repairId={9} photos={photos} onComplete={done} onBusyChange={vi.fn()} />);
    await confirm(user);
    await user.click(screen.getByRole('button', { name: 'Confirmar y guardar fotos' }));
    await waitFor(() => expect(uploadPhotoAttempt).toHaveBeenCalledOnce());
    act(() => authStore.setState({ token: sessionToken('s1', 2) }));
    await act(async () => finish(photo));
    await waitFor(() => expect(done).toHaveBeenCalledOnce());
    expect(getPhotoRequirements).toHaveBeenCalledOnce();
    act(() => authStore.setState({ token: null }));
  });
  it('ATESTACION_REQUERIDA refresca el panel y exige nueva confirmación antes de crear otro intento', async () => {
    const user = userEvent.setup();
    vi.mocked(uploadPhotoAttempt).mockRejectedValueOnce({ response: { status: 422, data: { code: 'ATESTACION_REQUERIDA' } } }).mockResolvedValueOnce(photo);
    const done = vi.fn();
    render(<PhotoUploadPanel repairId={9} photos={photos} onComplete={done} onBusyChange={vi.fn()} />);
    await confirm(user);
    await user.click(screen.getByRole('button', { name: 'Confirmar y guardar fotos' }));
    await screen.findByText(/Confirmá que el cliente autorizó/);
    expect(getPhotoRequirements).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('checkbox', { name: attestation })).not.toBeChecked();
    expect(screen.getByRole('button', { name: 'Confirmar y guardar fotos' })).toBeDisabled();
    await confirm(user);
    await user.click(screen.getByRole('button', { name: 'Confirmar y guardar fotos' }));
    await waitFor(() => expect(done).toHaveBeenCalled());
    expect(preparePhotoAttempt).toHaveBeenCalledTimes(2);
    expect(vi.mocked(uploadPhotoAttempt).mock.calls[0][1]).not.toBe(vi.mocked(uploadPhotoAttempt).mock.calls[1][1]);
  });
  it('un intento terminal conserva archivos y orden, solicita nueva autorización y no repite fotos completadas', async () => {
    const user = userEvent.setup();
    const done = vi.fn();
    const saved = attempt('saved');
    const expired = attempt('expired');
    const renewed = attempt('renewed');
    vi.mocked(preparePhotoAttempt).mockResolvedValueOnce(saved).mockResolvedValueOnce(expired).mockResolvedValueOnce(renewed);
    let expiredOnce = false;
    const writes: string[] = [];
    vi.mocked(uploadPhotoAttempt).mockImplementation(async (_repair, current) => {
      if (current.completed) return current.completed;
      if (current === expired && !expiredOnce) {
        expiredOnce = true;
        throw new PhotoIntentTerminalError();
      }
      writes.push(current.key);
      current.completed = photo;
      return photo;
    });
    render(<PhotoUploadPanel repairId={9} photos={[...photos, { file, momento: 'POST_REPARACION' }]} onComplete={done} onBusyChange={vi.fn()} />);
    await confirm(user);
    await user.click(screen.getByRole('button', { name: 'Confirmar y guardar fotos' }));
    await screen.findByText(/La intención anterior terminó/);
    expect(screen.getByText(/1 de 2 fotos guardadas/)).toBeVisible();
    expect(screen.getByRole('checkbox', { name: attestation })).not.toBeChecked();
    await confirm(user);
    await user.click(screen.getByRole('button', { name: 'Reintentar fotos' }));
    await waitFor(() => expect(done).toHaveBeenCalled());
    expect(writes).toEqual(['saved', 'renewed']);
    expect(preparePhotoAttempt).toHaveBeenCalledTimes(3);
    expect(vi.mocked(uploadPhotoAttempt).mock.calls.every(([repairId]) => repairId === 9)).toBe(true);
  });
  it('al desmontar aborta la operación y no ejecuta éxito tardío', async () => {
    const user = userEvent.setup();
    let finish!: (value: PrivatePhoto) => void;
    vi.mocked(uploadPhotoAttempt).mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
    const done = vi.fn();
    const { unmount } = render(<PhotoUploadPanel repairId={9} photos={photos} onComplete={done} onBusyChange={vi.fn()} />);
    await confirm(user);
    await user.click(screen.getByRole('button', { name: 'Confirmar y guardar fotos' }));
    await waitFor(() => expect(uploadPhotoAttempt).toHaveBeenCalled());
    const requestSignal = vi.mocked(uploadPhotoAttempt).mock.calls[0][2];
    unmount();
    expect(requestSignal.aborted).toBe(true);
    await act(async () => finish(photo));
    expect(done).not.toHaveBeenCalled();
  });
});
