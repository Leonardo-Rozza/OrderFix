import { useCallback, useEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { deletePrivatePhoto, getPrivatePhoto, listPrivatePhotos, type PrivatePhoto } from '../api/repairPhotos';
import { MOTIVO_FOTOS_CERRADA, MOTIVO_FOTOS_INGRESO_ENTREGADA } from '../config/reparacionReglas';
import type { EstadoReparacion } from '../features/reparaciones';
import { onPhotoSaved, usePhotoQueue } from '../lib/photoQueue';
import { authStore } from '../store/auth.store';
import type { MomentoFoto } from '../types';
import { formatDate } from '../utils/format';
import { sessionKey } from '../utils/jwt';
import { AddPhotosDialog } from './AddPhotosDialog';
import { BlobImage } from './BlobImage';
import { EstadoDeLaCola, MiniaturasEnCola } from './FotosEnCola';
import { PhotoSourceButtons } from './PhotoSourceButtons';
import { PhotoViewer } from './PhotoViewer';
import { btnGhost, card } from './ui';

const GROUPS: { momento: MomentoFoto; title: string; verb: string }[] = [
  { momento: 'INGRESO', title: 'Cómo llegó', verb: 'cómo llegó' },
  { momento: 'POST_REPARACION', title: 'Cómo se entregó', verb: 'cómo se entregó' },
];
type Bytes = Record<string, Blob | 'error'>;

const motivoBloqueo = (momento: MomentoFoto, estado: EstadoReparacion, editable: boolean): string | null => {
  if (estado === 'ENTREGADO') return momento === 'INGRESO' ? MOTIVO_FOTOS_INGRESO_ENTREGADA : null;
  return !editable || estado === 'CANCELADO' || estado === 'ABANDONADO' ? MOTIVO_FOTOS_CERRADA : null;
};

/** Pide los bytes recién cuando la miniatura está por verse; el tamaño fijo evita saltos. */
const Thumbnail = ({ photo, bytes, label, onLoad, onOpen }: {
  photo: PrivatePhoto; bytes: Blob | 'error' | undefined; label: string; onLoad: (id: string) => void; onOpen: () => void;
}) => {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined' || !ref.current) {
      onLoad(photo.id);
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      onLoad(photo.id);
    }, { rootMargin: '200px' });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [onLoad, photo.id]);
  return (
    <button ref={ref} type="button" aria-label={label} onClick={onOpen}
      className="grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-lg border border-border bg-surface-2 text-center text-xs text-text-3 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]">
      {bytes instanceof Blob ? <BlobImage blob={bytes} alt="" className="h-full w-full object-cover" />
        : bytes === 'error' ? 'No se pudo cargar' : '…'}
    </button>
  );
};

interface Props {
  repairId: number;
  estado: EstadoReparacion;
  /** false: la orden está cerrada. */
  editable: boolean;
}

export const RepairPhotos = (props: Props) => {
  const session = authStore((state) => sessionKey(state.token));
  // Cambiar reparación o sesión destruye todo el estado privado antes de renderizar las fotos nuevas.
  // Renovar el token no es cambiar de sesión: lo abierto sigue abierto.
  return <RepairPhotosSession key={`${props.repairId}:${session ?? ''}`} {...props} />;
};

const RepairPhotosSession = ({ repairId, estado, editable }: Props) => {
  const [photos, setPhotos] = useState<PrivatePhoto[] | null>(null);
  const [listError, setListError] = useState(false);
  const [reload, setReload] = useState(0);
  const [bytes, setBytes] = useState<Bytes>({});
  const [openedId, setOpenedId] = useState<string | null>(null);
  const [adding, setAdding] = useState<{ momento: MomentoFoto; files: File[] } | null>(null);
  const queued = usePhotoQueue(useShallow((state) => state.photos.filter((photo) => photo.repairId === repairId)));
  const listing = useRef(false);
  // Los bytes privados viven sólo acá: un pedido por foto, abortado al desmontar.
  const requests = useRef(new Map<string, AbortController>());

  useEffect(() => {
    const request = new AbortController();
    listing.current = true;
    void listPrivatePhotos(repairId, request.signal).then((data) => {
      if (request.signal.aborted) return;
      setPhotos(data);
      setListError(false);
    }).catch(() => { if (!request.signal.aborted) setListError(true); })
      .finally(() => { if (!request.signal.aborted) listing.current = false; });
    return () => request.abort();
  }, [repairId, reload]);

  // Una foto que terminó de guardarse detrás pasa a la lista con los bytes que ya están en el teléfono.
  useEffect(() => onPhotoSaved((photo, saved) => {
    if (photo.repairId !== repairId) return;
    requests.current.set(saved.id, new AbortController());
    setBytes((value) => ({ ...value, [saved.id]: photo.file }));
    setPhotos((value) => value && [...value.filter(({ id }) => id !== saved.id), saved]);
    // Una lista pedida antes de guardarla puede no traerla.
    if (listing.current) setReload((value) => value + 1);
  }), [repairId]);

  useEffect(() => {
    const current = requests.current;
    return () => {
      current.forEach((request) => request.abort());
      current.clear();
    };
  }, []);

  const load = useCallback((photoId: string) => {
    if (requests.current.has(photoId)) return;
    const request = new AbortController();
    requests.current.set(photoId, request);
    void getPrivatePhoto(repairId, photoId, request.signal).then((data) => {
      if (!request.signal.aborted) setBytes((value) => ({ ...value, [photoId]: data }));
    }).catch(() => {
      if (request.signal.aborted) return;
      requests.current.delete(photoId);
      setBytes((value) => ({ ...value, [photoId]: 'error' }));
    });
  }, [repairId]);

  // Una lectura fallida se reintenta sólo a pedido, desde el visor.
  const open = (photoId: string) => {
    if (bytes[photoId] !== 'error') load(photoId);
    setOpenedId(photoId);
  };
  const forget = (photoId: string) => setBytes((value) => Object.fromEntries(Object.entries(value).filter(([key]) => key !== photoId)));
  const opened = photos?.find((photo) => photo.id === openedId);
  const siblings = opened ? photos!.filter((photo) => photo.momento === opened.momento) : [];
  const openedGroup = GROUPS.find((group) => group.momento === opened?.momento);

  return (
    <>
      <section aria-labelledby={`fotos-${repairId}`} className={`${card} min-w-0 space-y-4 p-5`}>
        <div>
          <h2 id={`fotos-${repairId}`} className="text-[15px] font-extrabold">Fotos del equipo</h2>
          <p className="text-sm text-text-3">Solo las ve tu taller.</p>
        </div>
        {listError && (
          <div className="space-y-2">
            <p role="alert" className="text-sm text-danger">No pudimos cargar las fotos.</p>
            <button type="button" className={btnGhost} onClick={() => { setListError(false); setReload((value) => value + 1); }}>Reintentar</button>
          </div>
        )}
        {!photos && !listError && <p role="status" className="text-sm text-text-3">Cargando fotos…</p>}
        <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
          {GROUPS.map(({ momento, title, verb }) => {
            const blocked = motivoBloqueo(momento, estado, editable);
            const group = photos?.filter((photo) => photo.momento === momento);
            const waiting = queued.filter((photo) => photo.momento === momento);
            return (
              <section key={momento} aria-label={title} className="min-w-0 space-y-2">
                <h3 className="text-[12px] font-extrabold uppercase tracking-wide text-text-3">{title}</h3>
                {group && group.length + waiting.length === 0 && <p className="text-sm text-text-2">Todavía no hay fotos de {verb}.</p>}
                {(group?.length ?? 0) + waiting.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {group?.map((photo, index) => (
                      <Thumbnail key={photo.id} photo={photo} bytes={bytes[photo.id]} onLoad={load}
                        label={`Ver foto ${index + 1} de ${verb}, ${formatDate(photo.createdAt)}`}
                        onOpen={() => open(photo.id)} />
                    ))}
                    <MiniaturasEnCola photos={waiting} verb={verb} />
                  </div>
                )}
                {blocked ? <p className="text-sm text-text-3">{blocked}</p>
                  : <PhotoSourceButtons onFiles={(files) => setAdding({ momento, files })} />}
              </section>
            );
          })}
        </div>
        <EstadoDeLaCola repairId={repairId} photos={queued} />
      </section>

      {opened && openedGroup && (
        <PhotoViewer
          photos={siblings}
          index={siblings.indexOf(opened)}
          groupTitle={openedGroup.title}
          bytes={bytes[opened.id]}
          blockedReason={motivoBloqueo(opened.momento, estado, editable)}
          onShow={(index) => open(siblings[index].id)}
          onRetry={() => { forget(opened.id); load(opened.id); }}
          onDelete={async (signal) => {
            await deletePrivatePhoto(repairId, opened.id, signal);
            if (signal.aborted) return;
            const index = siblings.indexOf(opened);
            const next = siblings[index + 1] ?? siblings[index - 1];
            requests.current.get(opened.id)?.abort();
            requests.current.delete(opened.id);
            forget(opened.id);
            setPhotos((value) => value?.filter((photo) => photo.id !== opened.id) ?? null);
            if (next) open(next.id);
            else setOpenedId(null);
          }}
          onClose={() => setOpenedId(null)}
        />
      )}

      {adding && (
        <AddPhotosDialog
          repairId={repairId}
          momento={adding.momento}
          title={`Agregar fotos de ${GROUPS.find((group) => group.momento === adding.momento)!.verb}`}
          initialFiles={adding.files}
          closeLabel="Cancelar"
          onClose={() => setAdding(null)}
        />
      )}
    </>
  );
};
