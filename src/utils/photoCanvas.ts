/** La parte que depende del canvas del navegador, aislada para poder reemplazarla en los tests. */
export interface DecodedPhoto {
  width: number;
  height: number;
  source: CanvasImageSource;
  close: () => void;
}

const decodeWithImage = async (file: Blob): Promise<DecodedPhoto> => {
  const url = URL.createObjectURL(file);
  try {
    // Un <img> ya aplica la orientación EXIF al dibujarse.
    const image = new Image();
    image.src = url;
    await image.decode();
    return { width: image.naturalWidth, height: image.naturalHeight, source: image, close: () => undefined };
  } finally {
    URL.revokeObjectURL(url);
  }
};

export const decodePhoto = async (file: Blob): Promise<DecodedPhoto> => {
  if (typeof createImageBitmap !== 'function') return decodeWithImage(file);
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    return { width: bitmap.width, height: bitmap.height, source: bitmap, close: () => bitmap.close() };
  } catch {
    return decodeWithImage(file);
  }
};

export const encodeJpeg = (photo: DecodedPhoto, width: number, height: number, quality: number): Promise<Blob> => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) return Promise.reject(new Error('canvas'));
  // JPEG no tiene transparencia: sin fondo, las zonas transparentes salen negras.
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, width, height);
  context.drawImage(photo.source, 0, 0, width, height);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('canvas'))), 'image/jpeg', quality);
  });
};
