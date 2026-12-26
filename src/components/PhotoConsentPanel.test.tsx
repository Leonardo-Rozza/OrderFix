import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PhotoConsentPanel } from './PhotoConsentPanel';
import { getPhotoRequirements, type PhotoRequirements } from '../api/repairPhotos';
import { queuePhotos } from '../lib/photoQueue';

vi.mock('../api/repairPhotos', async (original) => ({
  ...await original<typeof import('../api/repairPhotos')>(), getPhotoRequirements: vi.fn(),
}));
vi.mock('../lib/photoQueue', () => ({ queuePhotos: vi.fn() }));

const snapshot: PhotoRequirements = {
  atestacionTexto: 'Confirmo que el cliente autorizó registrar fotos de su equipo.',
  limites: { maxBytes: 8_000_000, mimeTypes: ['image/jpeg', 'image/png'], maxFotos: 100 },
};
const photos = [{ file: new File(['a'], 'private-local.jpg', { type: 'image/jpeg' }), momento: 'INGRESO' as const }];
beforeEach(() => { vi.resetAllMocks(); vi.mocked(getPhotoRequirements).mockResolvedValue(snapshot); });

describe('PhotoConsentPanel', () => {
  it('sin la confirmación no se guarda nada; con ella sigue de inmediato, sin esperar la carga', async () => {
    const user = userEvent.setup();
    const done = vi.fn();
    render(<PhotoConsentPanel repairId={9} photos={photos} onDone={done} />);
    const submit = await screen.findByRole('button', { name: 'Confirmar y guardar fotos' });
    expect(submit).toBeDisabled();
    expect(screen.getByText('Tildá la confirmación para guardar.')).toBeVisible();
    expect(getPhotoRequirements).toHaveBeenCalledWith(9, expect.any(AbortSignal));
    expect(queuePhotos).not.toHaveBeenCalled();
    await user.click(screen.getByRole('checkbox', { name: snapshot.atestacionTexto }));
    await user.click(submit);
    expect(queuePhotos).toHaveBeenCalledWith(9, photos, snapshot);
    expect(done).toHaveBeenCalledOnce();
  });

  it('con las fotos deshabilitadas explica que la reparación se conserva y permite reintentar', async () => {
    const user = userEvent.setup();
    vi.mocked(getPhotoRequirements).mockRejectedValueOnce({ response: { status: 503 } });
    render(<PhotoConsentPanel repairId={9} photos={photos} onDone={vi.fn()} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('la reparación se conserva');
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reintentar carga de fotos' }));
    expect(await screen.findByRole('checkbox')).toBeVisible();
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });
});
