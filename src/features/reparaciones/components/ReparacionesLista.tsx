import { EmptyState } from '../../../components/EmptyState';
import { ErrorState } from '../../../components/ErrorState';
import { EstadoBadge } from '../../../components/EstadoBadge';
import { PagoChip } from '../../../components/PagoChip';
import { Pagination } from '../../../components/Pagination';
import { getEstadoMeta } from '../../../config/estados';
import { usePageBounds } from '../../../hooks/usePageBounds';
import { useReparacionesQuery } from '../api/reparaciones.queries';
import { clienteLabel, equipoLabel, ordenLabel, transicionesDe } from '../reparacion';
import type { EstadoReparacion, Reparacion } from '../types';
import { PrecioReparacion } from './PrecioReparacion';

// Encabezado y filas usan las mismas clases: así las columnas quedan siempre alineadas.
const COLUMNAS = {
  equipo: 'flex-[1.6] sm:flex-[3]',
  problema: 'sm:flex-[3]',
  estado: 'sm:flex-[1.5] sm:min-w-[190px]',
  precio: 'w-[80px] sm:w-auto sm:flex-[1] sm:min-w-[96px] sm:text-right',
  avanzar: 'w-11 sm:w-[40px]',
} as const;

/** Vista lista: una página de órdenes con su estado, pago y precio. */
export const ReparacionesLista = ({
  q,
  transitionsDisabled,
  estado,
  page,
  size,
  sort,
  onPage,
  onReplacePage,
  onOpen,
  onAdvance,
}: {
  q: string;
  transitionsDisabled: boolean;
  estado?: EstadoReparacion;
  page: number;
  size: number;
  sort?: string;
  onPage: (p: number) => void;
  onReplacePage: (p: number) => void;
  onOpen: (id: number) => void;
  onAdvance: (r: Reparacion) => void;
}) => {
  const {
    data,
    isLoading,
    isError,
    isFetching,
    isPlaceholderData,
    refetch,
  } = useReparacionesQuery({ q, estado, page, size, sort });
  const reparaciones = data?.content ?? [];
  const refreshing = isFetching && isPlaceholderData;
  usePageBounds(page, onReplacePage, data?.page, !isPlaceholderData);

  if (isError || (!isLoading && !data)) {
    return (
      <div className="rounded-2xl border border-border bg-surface">
        <ErrorState onRetry={() => void refetch()} message="No pudimos cargar las reparaciones." />
      </div>
    );
  }

  if (!isLoading && !isPlaceholderData && reparaciones.length === 0) {
    return (
      <div className="rounded-2xl border border-border bg-surface">
        <EmptyState title="No encontramos reparaciones" hint="Probá con otro filtro o término de búsqueda." />
      </div>
    );
  }

  return (
    <>
      {refreshing && (
        <div role="status" className="mb-2 px-1 text-[12.5px] font-semibold text-text-3">
          Actualizando resultados…
        </div>
      )}
      <div aria-busy={isLoading || refreshing} className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
        <div className="flex items-center gap-3 border-b border-border px-4 py-3 text-[11.5px] font-extrabold uppercase tracking-wide text-text-3">
          <div className={`min-w-0 ${COLUMNAS.equipo}`}>Equipo / Cliente</div>
          <div className={`hidden min-w-0 sm:block ${COLUMNAS.problema}`}>Problema</div>
          <div className={`hidden sm:block ${COLUMNAS.estado}`}>Estado</div>
          <div className={`text-right ${COLUMNAS.precio}`}>Precio</div>
          <div className={COLUMNAS.avanzar} />
        </div>
        {isLoading
          ? Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 border-b border-border px-4 py-3 last:border-0">
                <div className={`ofx-skel h-4 rounded ${COLUMNAS.equipo}`} />
                <div className={`ofx-skel hidden h-4 rounded sm:block ${COLUMNAS.problema}`} />
                <div className={`ofx-skel hidden h-5 rounded-full sm:block ${COLUMNAS.estado}`} />
                <div className={`ofx-skel h-4 rounded ${COLUMNAS.precio}`} />
                <div className={COLUMNAS.avanzar} />
              </div>
            ))
          : reparaciones.map((r) => {
          const meta = getEstadoMeta(r.estado);
          return (
            <article
              key={r.id}
              className="relative flex items-center gap-3 border-b border-border px-4 py-3 transition last:border-0 hover:bg-surface-2"
            >
              <button
                type="button"
                aria-label={`Abrir reparación ${ordenLabel(r)} — ${equipoLabel(r)}`}
                onClick={() => onOpen(r.id)}
                disabled={refreshing}
                className="absolute inset-0 z-0 cursor-pointer focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:cursor-wait"
              />
              <div className={`pointer-events-none relative z-10 min-w-0 ${COLUMNAS.equipo}`}>
                <div className="truncate text-[14px] font-bold">{equipoLabel(r)}</div>
                <div className="truncate text-[12.5px] text-text-2">{clienteLabel(r)}</div>
                {/* En mobile el estado va acá (la columna dedicada se oculta). */}
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5 sm:hidden">
                  <EstadoBadge estado={r.estado} />
                  <PagoChip
                    estado={r.estado}
                    estadoPago={r.estadoPago}
                    saldo={r.saldo}
                    excedente={r.excedente}
                    requiereRevision={r.requiereRevision}
                  />
                </div>
              </div>
              <div className={`pointer-events-none relative z-10 hidden min-w-0 truncate text-[13px] text-text-3 sm:block ${COLUMNAS.problema}`}>{r.descripcionProblema}</div>
              <div className={`pointer-events-none relative z-10 hidden sm:block ${COLUMNAS.estado}`}>
                <EstadoBadge estado={r.estado} />
                <div className="mt-1">
                  <PagoChip
                    estado={r.estado}
                    estadoPago={r.estadoPago}
                    saldo={r.saldo}
                    excedente={r.excedente}
                    requiereRevision={r.requiereRevision}
                  />
                </div>
              </div>
              <div className={`pointer-events-none relative z-10 text-right font-mono text-[13.5px] font-bold ${COLUMNAS.precio}`}><PrecioReparacion reparacion={r} /></div>
              {meta.next && transicionesDe(r).includes(meta.next) ? (
                <button
                  type="button"
                  aria-label="Avanzar estado" title="Avanzar estado"
                  onClick={() => onAdvance(r)}
                  disabled={transitionsDisabled || refreshing}
                  aria-busy={transitionsDisabled || refreshing}
                  className={`${COLUMNAS.avanzar} relative z-20 grid h-11 flex-shrink-0 place-items-center rounded-lg border border-border-strong bg-surface text-text-2 transition hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-60 sm:h-8`}
                >
                  <svg viewBox="0 0 24 24" width={15} height={15} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
                    <path d="m9 6 6 6-6 6" />
                  </svg>
                </button>
              ) : (
                <div className={COLUMNAS.avanzar} />
              )}
            </article>
          );
        })}
      </div>
      <div className="mt-3">
        <Pagination meta={data?.page} onChange={onPage} disabled={refreshing} />
      </div>
    </>
  );
};
