import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { usePhotoQueue, type QueuedPhoto } from '../lib/photoQueue';
import { FotosSinGuardarBanner } from './FotosSinGuardarBanner';

const foto = (id: string, repairId: number, error: string | null): QueuedPhoto => ({ id, repairId, error, momento: 'INGRESO', file: new File(['a'], id) });
const montar = (ruta = '/clientes') => render(<MemoryRouter initialEntries={[ruta]}><FotosSinGuardarBanner /></MemoryRouter>);
afterEach(() => act(() => usePhotoQueue.setState({ photos: [] })));

describe('FotosSinGuardarBanner', () => {
  it('mientras se guardan no molesta; si fallan lo dice y lleva a la reparación', () => {
    usePhotoQueue.setState({ photos: [foto('a', 9, null)] });
    montar();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    act(() => usePhotoQueue.setState({ photos: [foto('a', 9, 'x'), foto('b', 9, 'x'), foto('c', 9, null)] }));
    expect(screen.getByRole('alert')).toHaveTextContent('No se guardaron 2 fotos');
    expect(screen.getByRole('link', { name: 'Ver reparación' })).toHaveAttribute('href', '/reparaciones/9');
  });

  it('en la misma reparación no repite lo que ya dice la sección de fotos', () => {
    usePhotoQueue.setState({ photos: [foto('a', 9, 'x')] });
    montar('/reparaciones/9');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
