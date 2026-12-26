import { useEffect, useRef, useState } from 'react';
import { PhotoShrinkError, shrinkPhoto } from '../utils/shrinkPhoto';
import { BlobImage } from './BlobImage';
import { PhotoSourceButtons } from './PhotoSourceButtons';

interface FotoUploaderProps {
  id: string;
  value?: File[];
  onChange: (files: File[]) => void;
  disabled?: boolean;
  /** Avisa mientras las fotos elegidas todavía se están preparando. */
  onBusyChange?: (busy: boolean) => void;
  /** Archivos ya elegidos afuera (cámara o galería), para preparar al montar. */
  initialFiles?: File[];
  /** Aclaración debajo de los botones. */
  hint?: string;
}

/** Seleccionar o quitar archivos sólo afecta memoria local: no transmite metadatos ni bytes. */
export const FotoUploader = ({ id, value = [], onChange, disabled = false, onBusyChange, initialFiles, hint }: FotoUploaderProps) => {
  const pending = useRef(initialFiles);
  const [error, setError] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  // La preparación es asíncrona: agrega sobre la selección vigente, no sobre la del momento de elegir.
  const current = useRef(value);
  const alive = useRef(true);
  useEffect(() => { current.current = value; });
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);
  useEffect(() => {
    onBusyChange?.(preparing);
    return () => onBusyChange?.(false);
  }, [preparing, onBusyChange]);

  const add = async (files: File[]) => {
    if (files.length === 0) return;
    setError(null);
    setPreparing(true);
    const ready: File[] = [];
    let failed: string | null = null;
    // De a una: decodificar varias fotos grandes a la vez puede agotar la memoria del teléfono.
    for (const file of files) {
      try {
        ready.push(await shrinkPhoto(file));
      } catch (failure) {
        failed ??= failure instanceof PhotoShrinkError ? failure.message : 'No pudimos preparar una foto. Elegila de nuevo.';
      }
    }
    if (!alive.current) return;
    // Una foto que no se pudo preparar no descarta las que sí.
    if (ready.length > 0) onChange([...current.current, ...ready]);
    setError(failed);
    setPreparing(false);
  };
  useEffect(() => {
    const files = pending.current;
    pending.current = undefined;
    if (files) void add(files);
    // Sólo al montar: la referencia queda vacía después de la primera vez.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="min-w-0 space-y-2">
      <div className="flex flex-wrap items-center gap-4">
        {value.map((file, index) => (
          <div key={`${file.name}-${index}`} className="relative h-24 w-24">
            <BlobImage blob={file} alt={`Foto local ${index + 1}`} className="h-24 w-24 rounded-lg object-cover" />
            <button type="button" disabled={disabled} aria-label={`Quitar foto ${index + 1}`} title="Quitar foto"
              className="absolute -right-2 -top-2 grid h-11 w-11 place-items-center disabled:opacity-50"
              onClick={() => onChange(value.filter((_, position) => position !== index))}>
              {/* El área que se toca es más grande que lo que se ve, para no tapar la foto. */}
              <span aria-hidden="true" className="grid h-7 w-7 place-items-center rounded-full bg-danger text-lg font-bold leading-none text-bg shadow-md ring-2 ring-surface">×</span>
            </button>
          </div>
        ))}
      </div>
      <PhotoSourceButtons id={id} disabled={disabled || preparing} onFiles={(files) => void add(files)} />
      {preparing && <p role="status" className="text-sm text-text-2">Preparando foto…</p>}
      {hint && <p className="text-xs text-text-3">{hint}</p>}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
};
