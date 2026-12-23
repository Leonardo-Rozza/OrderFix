import { useSyncExternalStore } from 'react';
import { leerVersionNueva, observarVersion, recargarPagina } from '../lib/versionNueva';
import { btnPrimary, pageFrame } from './ui';

/** Nunca recarga por su cuenta: quien está cargando una reparación decide cuándo. */
export const VersionNuevaBanner = () => {
  const hayVersionNueva = useSyncExternalStore(observarVersion, leerVersionNueva, () => false);
  if (!hayVersionNueva) return null;

  return (
    <div role="status" className="border-b border-border-strong bg-surface-2 py-3">
      <div className={`${pageFrame} flex items-center gap-3`}>
        <div className="min-w-0 flex-1 text-[13px]">
          <p className="font-bold text-text">Hay una versión nueva de OrdenFix</p>
          <p className="text-text-2">Terminá lo que estés cargando y actualizá.</p>
        </div>
        <button type="button" className={`${btnPrimary} shrink-0`} onClick={() => recargarPagina()}>
          Actualizar
        </button>
      </div>
    </div>
  );
};
