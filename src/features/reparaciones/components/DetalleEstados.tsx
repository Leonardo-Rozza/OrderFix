import { ErrorState } from '../../../components/ErrorState';
import { Loader } from '../../../components/Loader';
import { btnGhost, card } from '../../../components/ui';

export const SectionLoader = ({ label }: { label: string }) => (
  <div
    role="status"
    aria-live="polite"
    className="flex min-h-24 items-center justify-center gap-2.5 px-5 py-6 text-[13px] text-text-3"
  >
    <Loader size="sm" />
    <span>Cargando {label}…</span>
  </div>
);

export const BackToBoard = ({ onBack }: { onBack: () => void }) => (
  <button
    type="button"
    onClick={onBack}
    className="mb-3.5 inline-flex items-center gap-1.5 text-[13.5px] font-bold text-text-2 transition hover:text-primary"
  >
    <svg viewBox="0 0 24 24" width={17} height={17} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
      <path d="m15 18-6-6 6-6" />
    </svg>
    Volver al tablero
  </button>
);

/** Misma grilla que el detalle para que los datos no muevan la pantalla al llegar. */
export const DetalleSkeleton = ({ onBack }: { onBack: () => void }) => (
  <div className="mx-auto max-w-4xl">
    <BackToBoard onBack={onBack} />
    <div role="status" aria-live="polite">
      <span className="sr-only">Cargando reparación…</span>
      <div aria-hidden="true" className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[1.7fr_1fr]">
        <div className="flex flex-col gap-4">
          <div className={`${card} p-5`}>
            <div className="flex items-start gap-3.5">
              <div className="ofx-skel h-14 w-14 flex-shrink-0 rounded-2xl" />
              <div className="min-w-0 flex-1 space-y-2.5">
                <div className="ofx-skel h-6 w-56 max-w-full rounded" />
                <div className="ofx-skel h-4 w-40 max-w-full rounded" />
              </div>
            </div>
            <div className="mt-4 space-y-2.5 border-t border-border pt-4">
              <div className="ofx-skel h-3.5 w-32 rounded" />
              <div className="ofx-skel h-4 w-full rounded" />
              <div className="ofx-skel h-4 w-2/3 rounded" />
            </div>
          </div>
          <div className="ofx-skel h-40 w-full rounded-2xl" />
        </div>
        <div className="flex flex-col gap-4">
          <div className="ofx-skel h-44 w-full rounded-2xl" />
          <div className="ofx-skel h-32 w-full rounded-2xl" />
        </div>
      </div>
    </div>
  </div>
);

export const DetalleError = ({ onRetry, onBack }: { onRetry: () => void; onBack: () => void }) => (
  <div className="ofx-in mx-auto max-w-md py-16">
    <ErrorState onRetry={onRetry} message="No pudimos cargar la reparación." />
    <div className="mt-2 text-center">
      <button className={btnGhost} onClick={onBack}>
        Volver al tablero
      </button>
    </div>
  </div>
);

export const DetalleNoEncontrado = ({ onBack }: { onBack: () => void }) => (
  <div className="ofx-in mx-auto max-w-md py-20 text-center">
    <div className="text-[16px] font-extrabold">No encontramos esa reparación</div>
    <div className="mt-1 text-[13px] text-text-3">Puede haber sido eliminada o no pertenece a tu taller.</div>
    <button className={`${btnGhost} mt-5`} onClick={onBack}>
      Volver al tablero
    </button>
  </div>
);
