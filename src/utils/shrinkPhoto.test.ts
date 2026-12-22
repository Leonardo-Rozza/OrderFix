import { beforeEach, describe, expect, it, vi } from 'vitest';
import { decodePhoto, encodeJpeg, type DecodedPhoto } from './photoCanvas';
import { PhotoShrinkError, shrinkPhoto } from './shrinkPhoto';

vi.mock('./photoCanvas', () => ({ decodePhoto: vi.fn(), encodeJpeg: vi.fn() }));

const decoded = (width: number, height: number): DecodedPhoto => ({
  width, height, source: {} as CanvasImageSource, close: vi.fn(),
});
const file = (type = 'image/jpeg', size?: number, name = 'IMG_01.HEIC.png') => {
  const value = new File(['abc'], name, { type });
  if (size !== undefined) Object.defineProperty(value, 'size', { value: size });
  return value;
};

beforeEach(() => {
  vi.mocked(decodePhoto).mockReset().mockResolvedValue(decoded(4000, 3000));
  vi.mocked(encodeJpeg).mockReset().mockResolvedValue(new Blob(['jpeg'], { type: 'image/jpeg' }));
});

describe('shrinkPhoto', () => {
  it('escala el lado más largo a 2000 px y recodifica como JPEG 0,82 con nombre .jpg', async () => {
    const result = await shrinkPhoto(file('image/png'));
    const [photo, width, height, quality] = vi.mocked(encodeJpeg).mock.calls[0];
    expect([width, height, quality]).toEqual([2000, 1500, 0.82]);
    expect(result.type).toBe('image/jpeg');
    expect(result.name).toBe('IMG_01.HEIC.jpg');
    expect(photo.close).toHaveBeenCalled();
  });

  it('respeta la proporción en vertical y nunca agranda', async () => {
    vi.mocked(decodePhoto).mockResolvedValueOnce(decoded(3000, 6000)).mockResolvedValueOnce(decoded(800, 600));
    await shrinkPhoto(file());
    await shrinkPhoto(file('image/webp'));
    expect(vi.mocked(encodeJpeg).mock.calls.map((call) => [call[1], call[2]])).toEqual([[1000, 2000], [800, 600]]);
  });

  it('acepta un original de más de 8 MB si el resultado entra en el límite', async () => {
    await expect(shrinkPhoto(file('image/jpeg', 20_000_000))).resolves.toBeInstanceOf(File);
  });

  it.each([
    ['text/plain', 3, /JPG, PNG o WebP/],
    ['image/jpeg', 0, /vacío/],
    ['image/jpeg', 60_000_001, /60 MB/],
  ])('rechaza %s de %i bytes antes de decodificar', async (type, size, message) => {
    await expect(shrinkPhoto(file(type, size))).rejects.toThrow(message);
    expect(decodePhoto).not.toHaveBeenCalled();
  });

  it('si el navegador no puede abrirla, dice qué hacer', async () => {
    vi.mocked(decodePhoto).mockRejectedValue(new Error('decode'));
    const failure = shrinkPhoto(file());
    await expect(failure).rejects.toBeInstanceOf(PhotoShrinkError);
    await expect(shrinkPhoto(file())).rejects.toThrow(/captura de pantalla/);
  });

  it('libera la imagen decodificada aunque falle la recodificación', async () => {
    const photo = decoded(10, 10);
    vi.mocked(decodePhoto).mockResolvedValue(photo);
    vi.mocked(encodeJpeg).mockRejectedValue(new Error('canvas'));
    await expect(shrinkPhoto(file())).rejects.toBeInstanceOf(PhotoShrinkError);
    expect(photo.close).toHaveBeenCalled();
  });
});
