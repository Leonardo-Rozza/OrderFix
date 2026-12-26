import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FotoUploader } from './FotoUploader';
import { decodePhoto, encodeJpeg } from '../utils/photoCanvas';

vi.mock('../utils/photoCanvas', () => ({ decodePhoto: vi.fn(), encodeJpeg: vi.fn() }));

const file = (name = 'local.jpg', type = 'image/jpeg') => new File(['foto'], name, { type });
const Harness = () => {
  const [files, setFiles] = useState<File[]>([]);
  return <FotoUploader id="fotos" value={files} onChange={setFiles} />;
};
beforeEach(() => {
  vi.mocked(decodePhoto).mockReset().mockResolvedValue({ width: 10, height: 10, source: {} as CanvasImageSource, close: () => undefined });
  vi.mocked(encodeJpeg).mockReset().mockResolvedValue(new Blob(['jpeg'], { type: 'image/jpeg' }));
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:local-preview'), revokeObjectURL: vi.fn() }));
});
afterEach(() => vi.unstubAllGlobals());

describe('FotoUploader — selección local', () => {
  it('seleccionar, quitar y desmontar no transmite archivos ni metadatos y revoca el preview', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const user = userEvent.setup();
    const { container, unmount } = render(<Harness />);
    fireEvent.change(container.querySelector('input')!, { target: { files: [file()] } });
    // La imagen se dibuja un instante antes de tener su dirección.
    await waitFor(() => expect(screen.getByAltText('Foto local 1')).toHaveAttribute('src', 'blob:local-preview'));
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Quitar foto 1' })).toHaveClass('h-11', 'w-11');
    await user.click(screen.getByRole('button', { name: 'Quitar foto 1' }));
    expect(screen.queryByAltText('Foto local 1')).not.toBeInTheDocument();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:local-preview');
    fireEvent.change(container.querySelector('input')!, { target: { files: [file()] } });
    await screen.findByAltText('Foto local 1');
    unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
  it.each(['image/svg+xml', 'text/plain'])('rechaza %s sin conservar la selección ni filtrar nombres', async (type) => {
    const change = vi.fn();
    const { container } = render(<FotoUploader id="fotos" onChange={change} />);
    fireEvent.change(container.querySelector('input')!, { target: { files: [file('secret-name', type)] } });
    expect(await screen.findByRole('alert')).toHaveTextContent('JPG, PNG o WebP');
    expect(screen.getByRole('alert')).not.toHaveTextContent('secret-name');
    expect(change).not.toHaveBeenCalled();
  });
  it.each([['video.mov', 'video/quicktime'], ['video.mp4', 'video/mp4']])('dice con todas las letras que los videos no entran: %s', async (name, type) => {
    const change = vi.fn();
    const { container } = render(<FotoUploader id="fotos" onChange={change} />);
    fireEvent.change(container.querySelector('input')!, { target: { files: [file(name, type)] } });
    expect(await screen.findByRole('alert')).toHaveTextContent('Los videos no se pueden guardar, solo fotos.');
    expect(change).not.toHaveBeenCalled();
    expect(decodePhoto).not.toHaveBeenCalled();
  });
  it('entrega la foto ya achicada como JPEG, también si el original es WebP o pesa más de 8 MB', async () => {
    const change = vi.fn();
    const { container } = render(<FotoUploader id="fotos" onChange={change} />);
    const large = file('grande.webp', 'image/webp');
    Object.defineProperty(large, 'size', { value: 20_000_000 });
    fireEvent.change(container.querySelector('input')!, { target: { files: [large] } });
    await waitFor(() => expect(change).toHaveBeenCalledOnce());
    const [[files]] = change.mock.calls as [[File[]]];
    expect(files.map(({ name, type }) => [name, type])).toEqual([['grande.jpg', 'image/jpeg']]);
  });
  it('mientras prepara avisa, bloquea otra elección e informa que está ocupado', async () => {
    let finish: (blob: Blob) => void = () => undefined;
    vi.mocked(encodeJpeg).mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
    const change = vi.fn();
    const busy = vi.fn();
    const { container } = render(<FotoUploader id="fotos" onChange={change} onBusyChange={busy} />);
    fireEvent.change(container.querySelector('input')!, { target: { files: [file()] } });
    expect(screen.getByRole('status')).toHaveTextContent('Preparando foto…');
    expect(screen.getByRole('button', { name: 'Agregar fotos' })).toBeDisabled();
    expect(busy).toHaveBeenLastCalledWith(true);
    await waitFor(() => expect(encodeJpeg).toHaveBeenCalled());
    finish(new Blob(['jpeg'], { type: 'image/jpeg' }));
    await waitFor(() => expect(busy).toHaveBeenLastCalledWith(false));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(change).toHaveBeenCalledOnce();
  });
  it('si una foto del lote no se puede abrir, lo avisa y agrega las demás a las que ya estaban', async () => {
    const previous = file('previa.jpg');
    const change = vi.fn();
    vi.mocked(decodePhoto).mockResolvedValueOnce({ width: 10, height: 10, source: {} as CanvasImageSource, close: () => undefined })
      .mockRejectedValueOnce(new Error('decode'));
    const { container } = render(<FotoUploader id="fotos" value={[previous]} onChange={change} />);
    fireEvent.change(container.querySelector('input')!, { target: { files: [file('buena.jpg'), file('rota.jpg'), file('otra.jpg')] } });
    expect(await screen.findByRole('alert')).toBeVisible();
    const [[files]] = change.mock.calls as [[File[]]];
    expect(files.map(({ name }) => name)).toEqual(['previa.jpg', 'buena.jpg', 'otra.jpg']);
  });
  it('en pantalla táctil ofrece la cámara y la galería', async () => {
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
    const change = vi.fn();
    const { container } = render(<FotoUploader id="fotos" onChange={change} />);
    expect(screen.getByRole('button', { name: 'Elegir de la galería' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Sacar foto' })).toBeVisible();
    fireEvent.change(container.querySelector('input[capture="environment"]')!, { target: { files: [file()] } });
    await waitFor(() => expect(change).toHaveBeenCalledOnce());
  });
  it('respeta disabled también ante un evento directo del input', () => {
    const change = vi.fn();
    const { container } = render(<FotoUploader id="fotos" value={[file()]} onChange={change} disabled />);
    fireEvent.change(container.querySelector('input')!, { target: { files: [file()] } });
    expect(change).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Agregar fotos' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Quitar foto 1' })).toBeDisabled();
  });
});
