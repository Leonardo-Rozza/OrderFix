import { Link, useLocation } from 'react-router';
import { usePhotoQueue } from '../lib/photoQueue';
import { btnPrimary, pageFrame } from './ui';

/** Las fotos se guardan detrás: si alguna falla, se dice en cualquier pantalla hasta que se resuelva. */
export const FotosSinGuardarBanner = () => {
  const { pathname } = useLocation();
  const photos = usePhotoQueue((state) => state.photos);
  const failed = photos.filter(({ error }) => error);
  // En la reparación ya lo dice la sección de fotos, con los botones para resolverlo.
  const other = failed.find(({ repairId }) => pathname !== `/reparaciones/${repairId}`);
  if (!other) return null;
  const count = failed.filter(({ repairId }) => repairId === other.repairId).length;

  return (
    <div role="alert" className="border-b border-border-strong bg-surface-2 py-3">
      <div className={`${pageFrame} flex items-center gap-3`}>
        <p className="min-w-0 flex-1 text-[13px] font-bold text-text">
          {count === 1 ? 'No se guardó 1 foto' : `No se guardaron ${count} fotos`} de una reparación
        </p>
        <Link to={`/reparaciones/${other.repairId}`} className={`${btnPrimary} shrink-0`}>Ver reparación</Link>
      </div>
    </div>
  );
};
