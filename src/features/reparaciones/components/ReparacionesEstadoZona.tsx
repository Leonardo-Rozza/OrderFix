import { useCallback, useEffect, useMemo, useRef } from 'react';
import { ErrorState } from '../../../components/ErrorState';
import type { EstadoMeta } from '../../../config/estados';
import { BOARD_PAGE_SIZE } from '../../../config/lists';
import { useReparacionesBoardInfiniteQuery } from '../api/reparaciones.queries';
import { projectReparacionesBoardPages } from '../reparacionesBoard';
import type { EstadoReparacion, Reparacion } from '../types';
import { ReparacionCard } from './ReparacionCard';

interface StateActions {
  transitionsDisabled: boolean;
  openDisabled: boolean;
  onOpen: (id: number) => void;
  onAdvance: (r: Reparacion) => void;
  onChangeState: (r: Reparacion) => void;
  onPreviewAvance?: (destino: EstadoReparacion | null) => void;
}

/** Columna de un estado del tablero: carga sus órdenes de a tandas y las muestra como tarjetas. */
export const ReparacionesEstadoZona = ({
  meta, q, cardColumns, transitionsDisabled, openDisabled, onOpen, onAdvance, onChangeState, onPreviewAvance,
}: { meta: EstadoMeta; q: string; cardColumns: string } & StateActions) => {
  const {
    data,
    isLoading,
    isError,
    error,
    isFetching,
    isFetchingNextPage,
    isFetchNextPageError,
    isRefetchError,
    hasNextPage,
    fetchNextPage,
    refetch,
  } = useReparacionesBoardInfiniteQuery({
    q,
    estado: meta.key,
    size: BOARD_PAGE_SIZE,
  });
  const projection = useMemo(
    () => projectReparacionesBoardPages(data?.pages, BOARD_PAGE_SIZE),
    [data?.pages],
  );
  const { items, total, visible, nextBatchSize } = projection;
  const hasData = data !== undefined;
  const initialError = !hasData && (isError || !isLoading);
  const refetchError = hasData && isRefetchError && !isFetchNextPageError;
  const refreshing = hasData && isFetching && !isFetchingNextPage;
  const interactionsDisabled = transitionsDisabled || refetchError;
  const openButtonsRef = useRef(new Map<number, HTMLButtonElement>());
  const pendingFocusIdsRef = useRef<Set<number> | null>(null);

  const loadNextPage = useCallback(() => {
    if (!hasNextPage || isFetching || interactionsDisabled) return;
    pendingFocusIdsRef.current = new Set(items.map(({ id }) => id));
    void fetchNextPage({ cancelRefetch: false });
  }, [fetchNextPage, hasNextPage, interactionsDisabled, isFetching, items]);

  useEffect(() => {
    const previousIds = pendingFocusIdsRef.current;
    if (!previousIds || isFetchingNextPage) return;
    if (isFetchNextPageError) {
      pendingFocusIdsRef.current = null;
      return;
    }

    const firstNew = items.find(({ id }) => !previousIds.has(id));
    if (firstNew) openButtonsRef.current.get(firstNew.id)?.focus();
    pendingFocusIdsRef.current = null;
  }, [isFetchNextPageError, isFetchingNextPage, items]);

  return (
    <section
      data-testid={`col-${meta.key}`}
      aria-labelledby={`estado-${meta.key}`}
      aria-busy={isLoading || isFetching}
      className="min-w-0 rounded-2xl border border-border bg-surface-2 p-3 sm:p-4"
    >
      <div className="flex items-center gap-2 px-1 pb-2">
        <span className={`grid h-6 w-6 place-items-center rounded-lg ${meta.textClass} ${meta.bgClass}`}>
          <svg viewBox="0 0 24 24" width={15} height={15} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
            <path d={meta.iconD} />
          </svg>
        </span>
        <h3 id={`estado-${meta.key}`} className="text-[13px] font-extrabold">{meta.label}</h3>
        {isLoading ? (
          <span className="ofx-skel ml-auto h-5 w-8 rounded-full" aria-label={`Cargando ${meta.label}`} />
        ) : (
          <span
            className="ml-auto rounded-full bg-surface-3 px-2 py-0.5 text-[11.5px] font-bold text-text-3"
            aria-label={!hasData || refetchError ? `Cantidad de ${meta.label} no disponible` : undefined}
          >
            {hasData && !refetchError ? total : '—'}
          </span>
        )}
      </div>
      <div className="flex min-h-[48px] flex-col gap-2.5">
        {refreshing && (
          <div role="status" className="rounded-lg bg-surface-3 px-3 py-2 text-[12px] font-semibold text-text-3">
            Actualizando resultados…
          </div>
        )}
        {refetchError && (
          <div role="alert" className="rounded-lg border border-warning bg-warning-soft px-3 py-2 text-[12px] font-semibold text-warning">
            <p>No pudimos actualizar esta etapa. Las transiciones quedan pausadas hasta reconciliarla.</p>
            <button
              type="button"
              onClick={() => void refetch()}
              disabled={isFetching}
              aria-label={`Actualizar ${meta.label}`}
              className="mt-2 inline-flex min-h-11 w-full touch-manipulation items-center justify-center rounded-btn border border-warning px-3 py-2 font-bold transition hover:bg-surface focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-0"
            >
              Actualizar
            </button>
          </div>
        )}
        {isLoading ? (
          Array.from({ length: 2 }).map((_, index) => (
            <div key={`sk-${index}`} className="ofx-skel h-[92px] rounded-xl" aria-hidden="true" />
          ))
        ) : initialError ? (
          <div className="overflow-hidden rounded-lg border border-border bg-surface">
            <ErrorState error={error}
              onRetry={() => void refetch()}
              title="No se pudo cargar esta etapa"
              message={`No pudimos consultar ${meta.label.toLowerCase()}. Reintentá sin perder la etapa elegida.`}
            />
          </div>
        ) : (
          <>
            <div className={`grid min-w-0 items-start gap-3 ${cardColumns}`}>
              {items.map((r) => (
                <ReparacionCard
                  key={r.id}
                  reparacion={r}
                  meta={meta}
                  openDisabled={openDisabled}
                  interactionsDisabled={interactionsDisabled}
                  botonAbrirRef={(node) => {
                    if (node) openButtonsRef.current.set(r.id, node);
                    else openButtonsRef.current.delete(r.id);
                  }}
                  onOpen={onOpen}
                  onAdvance={onAdvance}
                  onChangeState={onChangeState}
                  onPreviewAvance={onPreviewAvance}
                />
              ))}
            </div>
            {items.length === 0 && total === 0 && (
              <div className="rounded-lg border border-dashed border-border px-3 py-5 text-center text-[12.5px] text-text-3">
                {q.trim() ? 'Sin coincidencias en este estado' : 'Sin reparaciones'}
              </div>
            )}
            {isFetchNextPageError ? (
              <div role="alert" className="rounded-lg border border-danger bg-danger-soft px-3 py-2 text-[12px] font-semibold text-danger-fg">
                <p>No pudimos cargar más reparaciones. Lo que ya estaba visible se conserva.</p>
                <button
                  type="button"
                  onClick={loadNextPage}
                  disabled={interactionsDisabled || isFetching}
                  aria-label={`Reintentar carga en ${meta.label}`}
                  className="mt-2 inline-flex min-h-11 w-full touch-manipulation items-center justify-center rounded-btn border border-danger px-3 py-2 font-bold transition hover:bg-surface focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-0"
                >
                  Reintentar
                </button>
              </div>
            ) : hasNextPage ? (
              <div className="rounded-lg border border-border bg-surface px-2.5 py-2.5">
                <div
                  role="status"
                  aria-live="polite"
                  className="pb-2 text-center text-[11.5px] font-semibold text-text-2"
                >
                  {visible} de {total} visibles
                </div>
                <button
                  type="button"
                  onClick={loadNextPage}
                  disabled={interactionsDisabled || isFetching}
                  aria-busy={isFetchingNextPage}
                  aria-label={`Cargar ${nextBatchSize} reparaciones más en ${meta.label}`}
                  className="inline-flex min-h-11 w-full touch-manipulation items-center justify-center rounded-btn border border-primary bg-primary-soft px-3 py-2 text-[12px] font-extrabold text-primary-soft-fg transition hover:bg-primary hover:text-primary-fg focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-0"
                >
                  {isFetchingNextPage ? 'Cargando más…' : `Cargar ${nextBatchSize} más`}
                </button>
              </div>
            ) : (data?.pages.length ?? 0) > 1 ? (
              <div role="status" aria-live="polite" className="sr-only">
                {visible} de {total} visibles
              </div>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
};
