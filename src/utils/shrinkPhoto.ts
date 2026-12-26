import { validatePhotoFile } from '../api/repairPhotos';
import { decodePhoto, encodeJpeg } from './photoCanvas';

/** Formatos que se pueden elegir. El resultado siempre es JPEG. */
export const PHOTO_INPUT_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
const MAX_INPUT_BYTES = 60_000_000;
const MAX_SIDE = 2000;
const QUALITY = 0.82;
const UNREADABLE = 'No pudimos abrir esta foto. Sacala de nuevo o hacele una captura de pantalla y elegí la captura.';

/** El mensaje está pensado para mostrarse tal cual. */
export class PhotoShrinkError extends Error {}

/**
 * Achica una foto antes de subirla: respeta la orientación, limita el lado más
 * largo a 2000 px (nunca agranda) y la recodifica como JPEG. Recodificar además
 * descarta los metadatos del original, como la ubicación GPS.
 */
export const shrinkPhoto = async (file: File): Promise<File> => {
  if (file.type.startsWith('video/')) throw new PhotoShrinkError('Los videos no se pueden guardar, solo fotos.');
  if (!PHOTO_INPUT_TYPES.some((type) => type === file.type)) {
    throw new PhotoShrinkError('Elegí fotos JPG, PNG o WebP. Si es otro formato, hacele una captura de pantalla.');
  }
  if (file.size < 1) throw new PhotoShrinkError('Ese archivo está vacío. Elegí otra foto.');
  if (file.size > MAX_INPUT_BYTES) {
    throw new PhotoShrinkError('Esa foto pesa más de 60 MB. Sacala en una resolución menor y elegila de nuevo.');
  }
  try {
    const photo = await decodePhoto(file);
    try {
      const scale = Math.min(1, MAX_SIDE / Math.max(photo.width, photo.height));
      const blob = await encodeJpeg(photo,
        Math.max(1, Math.round(photo.width * scale)), Math.max(1, Math.round(photo.height * scale)), QUALITY);
      const result = new File([blob], `${file.name.replace(/\.[^.]*$/, '') || 'foto'}.jpg`, { type: 'image/jpeg' });
      validatePhotoFile(result);
      return result;
    } finally {
      photo.close();
    }
  } catch {
    throw new PhotoShrinkError(UNREADABLE);
  }
};
