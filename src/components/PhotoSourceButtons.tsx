import { useRef, useSyncExternalStore } from 'react';
import { PHOTO_INPUT_TYPES } from '../utils/shrinkPhoto';
import { btnGhost } from './ui';

const TOUCH_QUERY = '(pointer: coarse)';
const subscribe = (onChange: () => void) => {
  const media = window.matchMedia?.(TOUCH_QUERY);
  media?.addEventListener('change', onChange);
  return () => media?.removeEventListener('change', onChange);
};
const isTouch = () => window.matchMedia?.(TOUCH_QUERY)?.matches ?? false;

interface Props {
  onFiles: (files: File[]) => void;
  disabled?: boolean;
  /** Id del input de galería, para asociarlo desde afuera. */
  id?: string;
}

/** En pantallas táctiles separa la cámara de la galería; con mouse alcanza un solo botón. */
export const PhotoSourceButtons = ({ onFiles, disabled = false, id }: Props) => {
  const touch = useSyncExternalStore(subscribe, isTouch, () => false);
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const choose = (input: HTMLInputElement) => {
    if (disabled) return;
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (files.length > 0) onFiles(files);
  };
  const accept = PHOTO_INPUT_TYPES.join(',');

  return (
    <div className="flex min-w-0 flex-wrap gap-2">
      {touch && (
        <button type="button" className={btnGhost} disabled={disabled} onClick={() => camera.current?.click()}>
          Sacar foto
        </button>
      )}
      <button type="button" className={btnGhost} disabled={disabled} onClick={() => gallery.current?.click()}>
        {touch ? 'Elegir de la galería' : 'Agregar fotos'}
      </button>
      {touch && (
        <input ref={camera} type="file" accept={accept} capture="environment" disabled={disabled}
          className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(event) => choose(event.target)} />
      )}
      <input ref={gallery} id={id} type="file" accept={accept} multiple disabled={disabled}
        className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(event) => choose(event.target)} />
    </div>
  );
};
