import { useMemo } from 'react';
import { ErrorState } from '../../../components/ErrorState';
import { card } from '../../../components/ui';
import { MOTIVO_REPUESTOS_PRESUPUESTOS_CERRADA } from '../../../config/reparacionReglas';
import type { Repuesto } from '../../../types';
import { formatMoney } from '../../../utils/format';
import { SectionLoader } from './DetalleEstados';

interface Props {
  repuestos: Repuesto[];
  /** Total que informa el backend; si falta se suma desde los repuestos cargados. */
  totalServidor: number | null | undefined;
  pending: boolean;
  error: boolean;
  success: boolean;
  editable: boolean;
  /** Orden cancelada: sólo debe su cargo por revisión, los repuestos no se cobran. */
  noSeCobran?: boolean;
  isAdmin: boolean;
  onRetry: () => void;
  onAgregar: () => void;
  onEditar: (repuesto: Repuesto) => void;
  onEliminar: (repuesto: Repuesto) => void;
  /** Corrige el costo de una reparación cerrada, donde el repuesto ya no se edita. */
  onCambiarCosto?: (repuesto: Repuesto) => void;
}

const cantidadDe = (r: Repuesto) => r.cantidad ?? 1;

export const RepuestosSection = ({
  repuestos,
  totalServidor,
  pending: repuestosPending,
  error: repuestosError,
  success: repuestosSuccess,
  editable,
  noSeCobran,
  isAdmin,
  onRetry,
  onAgregar,
  onEditar,
  onEliminar,
  onCambiarCosto,
}: Props) => {
  const totalRepuestos = useMemo(() => repuestos.reduce((sum, r) => sum + (r.precio ?? 0) * cantidadDe(r), 0), [repuestos]);

  return (
    <section
      className={`${card} overflow-hidden`}
      aria-labelledby="repuestos-section-title"
      aria-busy={repuestosPending}
    >
      <div className="flex items-center gap-2 border-b border-border px-5 py-4 text-[15px] font-extrabold">
        <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="var(--text-3)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <path d="m7.5 4.27 9 5.15M21 8l-9 5-9-5 9-5 9 5zM3 8v8l9 5 9-5V8M12 13v8" />
        </svg>
        <h2 id="repuestos-section-title">Repuestos</h2>
        <span className="ml-auto" title={editable ? undefined : MOTIVO_REPUESTOS_PRESUPUESTOS_CERRADA}>
        <button
          type="button"
          onClick={() => { if (editable) onAgregar(); }}
          disabled={!repuestosSuccess}
          aria-disabled={!editable || undefined}
          aria-describedby={editable ? undefined : 'repuestos-cerrada'}
          className={`${editable ? '' : 'cursor-not-allowed opacity-50 '}inline-flex items-center gap-1 rounded-btn border border-border-strong bg-surface px-2.5 py-1 text-[12.5px] font-bold text-text-2 transition hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50`}
        >
          <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
          Agregar
        </button>
        </span>
      </div>
      {!editable && <p id="repuestos-cerrada" className="border-b border-border px-5 py-2 text-[12.5px] text-text-3">{MOTIVO_REPUESTOS_PRESUPUESTOS_CERRADA}</p>}
      {repuestosPending ? (
        <SectionLoader label="repuestos" />
      ) : repuestosError ? (
        <div role="alert">
          <ErrorState
            message="No pudimos cargar los repuestos."
            onRetry={() => onRetry()}
          />
        </div>
      ) : repuestosSuccess ? (
        <>
          {repuestos.map((rp) => (
            <div key={rp.id} className="group flex flex-wrap items-center gap-3 border-b border-border px-4 py-3 sm:flex-nowrap sm:px-5">
              <div className="min-w-0 flex-1">
                <div className="truncate text-[14px] font-semibold">{rp.nombre}</div>
                {rp.descripcion && <div className="truncate text-[12px] text-text-3">{rp.descripcion}</div>}
                {rp.articuloId != null && (
                  <div className="mt-0.5 flex flex-wrap gap-x-2 text-[12px] text-text-3">
                    <span>Del inventario</span>
                    {noSeCobran && (
                      <span className={rp.stockDevuelto ? 'font-semibold text-success' : 'font-semibold text-text-2'}>
                        {rp.stockDevuelto ? 'Devuelto al stock' : 'No volvió al stock'}
                      </span>
                    )}
                  </div>
                )}
                {isAdmin && rp.costo != null && (
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[12px] text-text-3">
                    <span>Costo por unidad: {formatMoney(rp.costo)}</span>
                    {!editable && !rp.stockDevuelto && onCambiarCosto && (
                      <button
                        type="button"
                        aria-label={`Cambiar costo de ${rp.nombre}`}
                        onClick={() => onCambiarCosto(rp)}
                        className="inline-flex min-h-11 touch-manipulation items-center rounded-md px-1 font-bold text-primary underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] sm:min-h-0"
                      >
                        Cambiar
                      </button>
                    )}
                  </div>
                )}
              </div>
              <div className="text-right">
                <span className="block font-mono text-[13.5px] font-bold">{formatMoney((rp.precio ?? 0) * cantidadDe(rp))}</span>
                {cantidadDe(rp) > 1 && (
                  <span className="block font-mono text-[11.5px] text-text-3">{cantidadDe(rp)} × {formatMoney(rp.precio)}</span>
                )}
              </div>
              <div className="flex w-full justify-end gap-1 opacity-100 transition sm:w-auto sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                <button
                  type="button"
                  aria-label="Editar" title={editable ? 'Editar' : MOTIVO_REPUESTOS_PRESUPUESTOS_CERRADA}
                  aria-disabled={!editable || undefined}
                  aria-describedby={editable ? undefined : 'repuestos-cerrada'}
                  onClick={() => { if (editable) onEditar(rp); }}
                  className={`${editable ? '' : 'cursor-not-allowed opacity-50 '}grid h-11 w-11 place-items-center rounded-btn border border-border-strong bg-surface text-text-2 transition hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] sm:h-8 sm:w-8`}
                >
                  <svg viewBox="0 0 24 24" width={13} height={13} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
                  </svg>
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    aria-label="Eliminar" title={editable ? 'Eliminar' : MOTIVO_REPUESTOS_PRESUPUESTOS_CERRADA}
                    aria-disabled={!editable || undefined}
                    aria-describedby={editable ? undefined : 'repuestos-cerrada'}
                    onClick={() => { if (editable) onEliminar(rp); }}
                    className={`${editable ? '' : 'cursor-not-allowed opacity-50 '}grid h-11 w-11 place-items-center rounded-btn border border-border-strong bg-surface text-text-2 transition hover:border-danger hover:text-danger focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] sm:h-8 sm:w-8`}
                  >
                    <svg viewBox="0 0 24 24" width={13} height={13} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />
                    </svg>
                  </button>
                )}
              </div>
            </div>
          ))}
          {repuestos.length === 0 && (
            <div className="px-5 py-5 text-center text-[13.5px] text-text-3">Sin repuestos cargados.</div>
          )}
        </>
      ) : null}
      {noSeCobran && <p className="border-t border-border px-5 py-2 text-[12.5px] text-text-3">No se cobran: la reparación se canceló.</p>}
      <div className="flex items-center justify-between bg-surface-2 px-5 py-3.5">
        <span className="text-[14px] font-extrabold">{noSeCobran ? 'Repuestos usados (no se cobran)' : 'Total repuestos'}</span>
        <span className={`font-mono text-[15px] font-extrabold ${noSeCobran ? 'text-text-3' : 'text-primary'}`}>
          {repuestosSuccess ? formatMoney(totalServidor ?? totalRepuestos) : '—'}
        </span>
      </div>
    </section>
  );
};
