import { afterEach, describe, expect, it, vi } from 'vitest';
import { decodePhoto, encodeJpeg } from './photoCanvas';

afterEach(() => { vi.unstubAllGlobals(); });

describe('photoCanvas', () => {
  it('decodifica respetando la orientación EXIF', async () => {
    const bitmap = { width: 3, height: 4, close: vi.fn() };
    const create = vi.fn().mockResolvedValue(bitmap);
    vi.stubGlobal('createImageBitmap', create);
    const file = new File(['a'], 'a.jpg', { type: 'image/jpeg' });
    const photo = await decodePhoto(file);
    expect(create).toHaveBeenCalledWith(file, { imageOrientation: 'from-image' });
    expect([photo.width, photo.height]).toEqual([3, 4]);
    photo.close();
    expect(bitmap.close).toHaveBeenCalled();
  });

  it('pinta fondo blanco antes de la imagen y pide JPEG', async () => {
    const calls: string[] = [];
    const context = {
      set fillStyle(value: string) { calls.push(`style ${value}`); },
      fillRect: () => calls.push('fillRect'),
      drawImage: () => calls.push('drawImage'),
    };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as never);
    const toBlob = vi.spyOn(HTMLCanvasElement.prototype, 'toBlob')
      .mockImplementation((done) => done(new Blob(['j'], { type: 'image/jpeg' })));
    await encodeJpeg({ width: 2, height: 2, source: {} as CanvasImageSource, close: vi.fn() }, 2, 2, 0.82);
    expect(calls).toEqual(['style #ffffff', 'fillRect', 'drawImage']);
    expect(toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/jpeg', 0.82);
  });
});
