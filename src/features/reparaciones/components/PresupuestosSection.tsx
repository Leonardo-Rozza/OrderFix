import { ErrorState } from '../../../components/ErrorState';
import { PresupuestoBadge } from '../../../components/PresupuestoBadge';
import { card } from '../../../components/ui';
import { calidadLabel, esSinDesglose } from '../../../config/presupuestos';
import { MOTIVO_REPUESTOS_PRESUPUESTOS_CERRADA } from '../../../config/reparacionReglas';
import type { Presupuesto } from '../../../types';
import { formatDate, formatDayAndTime, formatMoney } from '../../../utils/format';
import { SectionLoader } from './DetalleEstados';

interface Props {
  presupuestos: Presupuesto[];
  pending: boolean;
  error: boolean;
  success: boolean;
  editable: boolean;
  responderPending: boolean;
  represupuestarPending: boolean;
  onRetry: () => void;
  onNuevo: () => void;
  onResponder: (presupuestoId: number, accion: 'aprobar' | 'rechazar') => void;
  onRepresupuestar: (presupuestoId: number) => void;
}

export const PresupuestosSection = ({
  presupuestos,
  pending: presupuestosPending,
  error: presupuestosError,
  success: presupuestosSuccess,
  editable,
  responderPending,
  represupuestarPending,
  onRetry,
  onNuevo,
  onResponder,
  onRepresupuestar,
}: Props) => (
  <section
    className={`${card} overflow-hidden`}
    aria-labelledby="presupuestos-section-title"
    aria-busy={presupuestosPending}
  >
    <div className="flex items-center gap-2 border-b border-border px-5 py-4 text-[15px] font-extrabold">
      <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="var(--text-3)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6 M9 13h6 M9 17h6" />
      </svg>
      <h2 id="presupuestos-section-title">Presupuestos</h2>
      <span className="ml-auto" title={editable ? undefined : MOTIVO_REPUESTOS_PRESUPUESTOS_CERRADA}>
      <button
        type="button"
        onClick={() => { if (editable) onNuevo(); }}
        disabled={!presupuestosSuccess}
        aria-disabled={!editable || undefined}
        aria-describedby={editable ? undefined : 'presupuestos-cerrada'}
        className={`${editable ? '' : 'cursor-not-allowed opacity-50 '}inline-flex items-center gap-1 rounded-btn border border-border-strong bg-surface px-2.5 py-1 text-[12.5px] font-bold text-text-2 transition hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50`}
      >
        <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 5v14M5 12h14" />
        </svg>
        Nuevo
      </button>
      </span>
    </div>
    {!editable && <p id="presupuestos-cerrada" className="border-b border-border px-5 py-2 text-[12.5px] text-text-3">{MOTIVO_REPUESTOS_PRESUPUESTOS_CERRADA}</p>}
    {presupuestosPending ? (
      <SectionLoader label="presupuestos" />
    ) : presupuestosError ? (
      <div role="alert">
        <ErrorState
          message="No pudimos cargar los presupuestos."
          onRetry={() => onRetry()}
        />
      </div>
    ) : presupuestosSuccess && presupuestos.length === 0 ? (
      <div className="px-5 py-5 text-center text-[13.5px] text-text-3">
        Sin presupuestos. Creá uno para que el cliente lo apruebe desde el seguimiento.
      </div>
    ) : presupuestosSuccess ? (
      presupuestos.map((p, index) => {
        // The list is newest first, and only the latest budget can be answered.
        const vigente = index === 0;
        const pendiente = p.estado === 'PENDIENTE' && !p.vencido;
        const reemplazado = pendiente && !vigente;
        const vencido = p.estado === 'VENCIDO' || p.vencido;
        return (
          <div key={p.id} data-testid="presupuesto-row" className="border-b border-border px-5 py-3.5 last:border-0">
            <div className="flex flex-wrap items-center gap-2.5">
              {reemplazado ? (
                <span className="inline-flex items-center rounded-full bg-surface-3 px-2.5 py-1 text-[11.5px] font-extrabold text-text-2">
                  Reemplazado
                </span>
              ) : (
                <PresupuestoBadge estado={p.estado} />
              )}
              {p.tipo === 'ADICIONAL' && (
                <span className="rounded-full bg-surface-3 px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-text-2">
                  Adicional
                </span>
              )}
              <span className="text-[12.5px] text-text-3">{formatDate(p.createdAt)}</span>
              <span className="ml-auto font-mono text-[15px] font-extrabold text-primary">{formatMoney(p.total)}</span>
            </div>
            <div className="mt-2 space-y-1">
              {esSinDesglose(p.items) ? <p className="text-[13px] text-text-2">Precio total, sin desglose</p> : p.items.map((it, idx) => (
                <div key={idx} className="flex justify-between gap-3 text-[13px] text-text-2">
                  <span className="min-w-0 truncate">
                    {it.cantidad}× {it.descripcion}
                    {calidadLabel(it.calidad) && (
                      <span className="ml-1.5 rounded bg-surface-3 px-1.5 py-0.5 text-[10.5px] font-bold text-text-3">
                        {calidadLabel(it.calidad)}
                      </span>
                    )}
                  </span>
                  <span className="font-mono">{formatMoney(it.cantidad * it.precioUnitario)}</span>
                </div>
              ))}
            </div>
            {(p.manoDeObraTotal ?? 0) > 0 && (p.repuestosTotal ?? 0) > 0 && (
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-text-3">
                <span>
                  Mano de obra: <span className="font-mono font-semibold">{formatMoney(p.manoDeObraTotal)}</span>
                </span>
                <span>
                  Repuestos: <span className="font-mono font-semibold">{formatMoney(p.repuestosTotal)}</span>
                </span>
              </div>
            )}
            {pendiente && p.validoHasta && (
              <div className="mt-1.5 text-[12px] text-text-3">Válido hasta el {formatDate(p.validoHasta)}</div>
            )}
            {p.respondidoPor === 'CLIENTE' && (p.estado === 'APROBADO' || p.estado === 'RECHAZADO') && (
              <div className="mt-2 text-[12.5px] font-semibold text-text-2">
                El cliente {p.estado === 'APROBADO' ? 'aprobó' : 'rechazó'} el presupuesto
                {formatDayAndTime(p.fechaRespuesta) ? ` el ${formatDayAndTime(p.fechaRespuesta)}` : ''}
              </div>
            )}
            {p.observaciones && <div className="mt-2 text-[12.5px] text-text-3">{p.observaciones}</div>}

            {reemplazado && (
              <p className="mt-3 text-[12.5px] text-text-3">Lo reemplazó un presupuesto más nuevo; solo se puede responder el último.</p>
            )}

            {pendiente && vigente && (
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={responderPending}
                  aria-disabled={!editable || undefined}
                  aria-describedby={editable ? undefined : 'presupuestos-cerrada'}
                  title={editable ? undefined : MOTIVO_REPUESTOS_PRESUPUESTOS_CERRADA}
                  onClick={() => { if (editable) onResponder(p.id, 'aprobar'); }}
                  className="inline-flex items-center gap-1 rounded-btn border border-border-strong bg-surface px-2.5 py-1 text-[12.5px] font-bold text-success transition hover:border-success disabled:opacity-50"
                >
                  Aprobar
                </button>
                <button
                  type="button"
                  disabled={responderPending}
                  aria-disabled={!editable || undefined}
                  aria-describedby={editable ? undefined : 'presupuestos-cerrada'}
                  title={editable ? undefined : MOTIVO_REPUESTOS_PRESUPUESTOS_CERRADA}
                  onClick={() => { if (editable) onResponder(p.id, 'rechazar'); }}
                  className="inline-flex items-center gap-1 rounded-btn border border-border-strong bg-surface px-2.5 py-1 text-[12.5px] font-bold text-text-2 transition hover:border-danger hover:text-danger disabled:opacity-50"
                >
                  Rechazar
                </button>
                <span className="self-center text-[11.5px] text-text-3">
                  (si el cliente respondió en persona; también puede hacerlo desde el link)
                </span>
                <p className="basis-full text-[12px] text-text-3">
                  {p.tipo === 'ADICIONAL'
                    ? 'Al aprobarlo, su total se suma al precio estimado.'
                    : 'Al aprobarlo, su total pasa a ser el precio estimado.'}
                </p>
              </div>
            )}
            {vencido && (
              <div className="mt-3">
                <button
                  type="button"
                  disabled={represupuestarPending}
                  aria-disabled={!editable || undefined}
                  aria-describedby={editable ? undefined : 'presupuestos-cerrada'}
                  title={editable ? undefined : MOTIVO_REPUESTOS_PRESUPUESTOS_CERRADA}
                  onClick={() => { if (editable) onRepresupuestar(p.id); }}
                  className="inline-flex items-center gap-1.5 rounded-btn border border-border-strong bg-surface px-2.5 py-1 text-[12.5px] font-bold text-text-2 transition hover:border-primary hover:text-primary disabled:opacity-50"
                >
                  <svg viewBox="0 0 24 24" width={13} height={13} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6" />
                  </svg>
                  Re-presupuestar
                </button>
              </div>
            )}
          </div>
        );
      })
    ) : null}
  </section>
);
