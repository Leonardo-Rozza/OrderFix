import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { listPrivatePhotos, type PrivatePhoto } from '../../../api/repairPhotos';
import { usePhotoQueue } from '../../../lib/photoQueue';
import { authStore } from '../../../store/auth.store';
import { DeliveryPhotoOffer } from './DeliveryPhotoOffer';

vi.mock('../../../api/repairPhotos', async (original) => ({
  ...await original<typeof import('../../../api/repairPhotos')>(), listPrivatePhotos: vi.fn(),
}));

const foto = (momento: PrivatePhoto['momento']): PrivatePhoto => ({
  id: '00000000-0000-4000-8000-000000000001', momento, mimeType: 'image/jpeg', bytes: 1,
  sha256: 'a'.repeat(64), createdAt: '2026-09-09T12:00:00Z',
});
const title = '¿Guardás una foto de cómo se entregó?';

beforeEach(() => { vi.mocked(listPrivatePhotos).mockReset().mockResolvedValue([foto('INGRESO')]); });

describe('DeliveryPhotoOffer', () => {
  it('ofrece la foto de entrega, explica para qué y se cierra con "Ahora no"', async () => {
    const user = userEvent.setup();
    const done = vi.fn();
    render(<DeliveryPhotoOffer repairId={9} onDone={done} />);
    const dialog = await screen.findByRole('dialog', { name: title });
    expect(dialog).toHaveTextContent('Queda en la reparación por si hay un reclamo.');
    expect(screen.getByRole('button', { name: 'Agregar fotos' })).toBeEnabled();
    await user.click(screen.getByRole('button', { name: 'Ahora no' }));
    expect(done).toHaveBeenCalledOnce();
  });

  it.each([
    ['ya tiene una foto de entrega', () => vi.mocked(listPrivatePhotos).mockResolvedValue([foto('POST_REPARACION')])],
    ['no se pueden leer las fotos', () => vi.mocked(listPrivatePhotos).mockRejectedValue(new Error('503'))],
  ])('no la ofrece si %s', async (_caso, preparar) => {
    preparar();
    const done = vi.fn();
    render(<DeliveryPhotoOffer repairId={9} onDone={done} />);
    await waitFor(() => expect(done).toHaveBeenCalledOnce());
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('no la ofrece si la foto de entrega todavía se está guardando', async () => {
    usePhotoQueue.setState({ photos: [{ id: 'a', repairId: 9, momento: 'POST_REPARACION', file: new File(['a'], 'a'), error: null }] });
    const done = vi.fn();
    render(<DeliveryPhotoOffer repairId={9} onDone={done} />);
    await waitFor(() => expect(done).toHaveBeenCalledOnce());
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    act(() => usePhotoQueue.setState({ photos: [] }));
  });

  it('no se superpone con otro diálogo abierto', async () => {
    const done = vi.fn();
    render(<><div role="dialog" aria-modal="true" aria-label="Otro" /><DeliveryPhotoOffer repairId={9} onDone={done} /></>);
    await waitFor(() => expect(done).toHaveBeenCalledOnce());
    expect(screen.queryByRole('dialog', { name: title })).not.toBeInTheDocument();
  });

  it('si cambia la sesión se descarta', async () => {
    const done = vi.fn();
    render(<DeliveryPhotoOffer repairId={9} onDone={done} />);
    await screen.findByRole('dialog', { name: title });
    act(() => authStore.setState({ token: 'other-session' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(done).toHaveBeenCalledOnce();
    act(() => authStore.setState({ token: null }));
  });
});
