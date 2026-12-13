import { PagoChip } from '../../../components/PagoChip';
import { ORDEN_CERRADA_SIN_CAMBIOS } from '../../../config/reparacionReglas';
import type { EstadoMeta } from '../../../config/estados';
import { formatMoney } from '../../../utils/format';
import { clienteLabel, equipoLabel, ordenLabel, transicionesDe } from '../reparacion';
import type { Reparacion } from '../types';

interface Props {
  reparacion: Reparacion;
  /** Estado de la columna en la que se muestra la tarjeta. */
  meta: EstadoMeta;
  openDisabled: boolean;
  interactionsDisabled: boolean;
  /** Registra el botón que abre la orden para devolverle el foco al paginar. */
  botonAbrirRef: (node: HTMLButtonElement | null) => void;
  onOpen: (id: number) => void;
  onAdvance: (r: Reparacion) => void;
  onChangeState: (r: Reparacion) => void;
}

/** Tarjeta de una orden dentro de la columna de su estado. */
export const ReparacionCard = ({
  reparacion: r,
  meta,
  openDisabled,
  interactionsDisabled,
  botonAbrirRef,
  onOpen,
  onAdvance,
  onChangeState,
}: Props) => (
  <article
    key={r.id}
    data-testid={`card-${r.id}`}
    className="relative flex min-w-0 flex-col rounded-xl border border-border bg-surface p-3 shadow-sm transition hover:border-border-strong"
    style={{ borderLeft: `3px solid ${meta.cssVar}` }}
  >
    <button
      ref={botonAbrirRef}
      type="button"
      aria-label={`Abrir reparación ${ordenLabel(r)} — ${equipoLabel(r)}`}
      onClick={() => onOpen(r.id)}
      disabled={openDisabled}
      className="absolute inset-0 z-0 cursor-pointer rounded-xl focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:cursor-wait"
    />
    <div className="pointer-events-none relative z-10 flex min-w-0 flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
      <div className="min-w-0 flex-1 text-[14px] font-extrabold [overflow-wrap:anywhere]">{equipoLabel(r)}</div>
      <span className="font-mono text-[11px] font-bold text-text-3">{ordenLabel(r)}</span>
    </div>
    <div className="pointer-events-none relative z-10 mt-1 text-[12.5px] font-semibold text-text-2 [overflow-wrap:anywhere]">{clienteLabel(r)}</div>
    <div className="pointer-events-none relative z-10 mt-2 line-clamp-2 text-[12.5px] leading-snug text-text-3 [overflow-wrap:anywhere]">{r.descripcionProblema}</div>
    <div className="pointer-events-none relative z-10 mt-auto flex flex-wrap items-center gap-2 pt-3">
      <span className="max-w-full font-mono text-[13.5px] font-extrabold [overflow-wrap:anywhere]" style={{ color: meta.cssVar }}>
        {formatMoney(r.total ?? r.precioFinal ?? r.precioEstimado)}
      </span>
      <PagoChip estadoPago={r.estadoPago} saldo={r.saldo} excedente={r.excedente} requiereRevision={r.requiereRevision} />
    </div>
    {transicionesDe(r).length === 0 ? (
      <p className="pointer-events-none relative z-10 mt-3 border-t border-border pt-3 text-[12px] text-text-3">
        {ORDEN_CERRADA_SIN_CAMBIOS}
      </p>
    ) : (
      <div className="relative z-20 mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
        <button type="button" aria-label={`Cambiar estado de ${ordenLabel(r)}`} onClick={() => onChangeState(r)} disabled={interactionsDisabled}
          className="min-h-11 rounded-lg px-2 text-[12px] font-bold text-text-2 transition hover:text-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-60">
          Cambiar estado
        </button>
        {meta.next && transicionesDe(r).includes(meta.next) && (
          <button type="button" onClick={() => onAdvance(r)} disabled={interactionsDisabled} aria-busy={interactionsDisabled}
            className="ml-auto inline-flex min-h-11 items-center gap-1 rounded-lg border border-border-strong bg-surface px-3 py-2 text-[12px] font-bold text-text-2 transition hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-60">
            Avanzar
            <svg viewBox="0 0 24 24" width={13} height={13} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round"><path d="m9 6 6 6-6 6" /></svg>
          </button>
        )}
      </div>
    )}
  </article>
);
