import { useState } from 'react';
import { Link } from 'react-router';
import { BotonConMotivo, MotivoVisible } from '../../../components/BotonConMotivo';
import { motivoSoloLectura } from '../../../config/planReglas';
import { ErrorState } from '../../../components/ErrorState';
import { btnGhost, card } from '../../../components/ui';
import { metodoLabel } from '../../../config/cobros';
import type { Cobro, CobrosReparacion } from '../../../types';
import { formatDate, formatDateTime, formatMoney } from '../../../utils/format';
import { SectionLoader } from './DetalleEstados';

/** Aviso de un cobro cuyo registro quedó a medias en esta pestaña: se retoma sin duplicar el pago. */
export const CobroRecuperacionCard = ({ onRecuperar }: { onRecuperar: () => void }) => (
  <div className={`${card} p-4 text-[13px] text-text-2`}>
    <p>Hay una recuperación de cobro para revisar en esta pestaña. No registres el mismo pago como un cobro nuevo.</p>
    <button type="button" className={`${btnGhost} mt-3`} onClick={() => onRecuperar()}>
      Recuperar cobro pendiente
    </button>
  </div>
);

interface Props {
  reparacionId: number;
  cobros: CobrosReparacion | undefined;
  pending: boolean;
  error: boolean;
  success: boolean;
  isAdmin: boolean;
  /** Sin PRO los cobros se ven pero no se registran ni se anulan. */
  soloLectura?: boolean;
  onRetry: () => void;
  onRegistrar: () => void;
  onAnular: (cobro: Cobro) => void;
}

/** Cobros de la orden (PRO): resumen de importes y detalle de cada movimiento. */
export const CobrosSection = ({
  reparacionId,
  cobros,
  pending: cobrosPending,
  error: cobrosError,
  success: cobrosSuccess,
  isAdmin,
  soloLectura = false,
  onRetry,
  onRegistrar,
  onAnular,
}: Props) => {
  const [motivoVisible, onMotivo] = useState<string | null>(null);
  const motivoPlan = soloLectura ? motivoSoloLectura('Cobros', isAdmin) : null;
  return (
  <section
    className={`${card} overflow-hidden`}
    aria-labelledby="cobros-section-title"
    aria-busy={cobrosPending}
  >
    <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3 text-[15px] font-extrabold sm:px-5 sm:py-4">
      <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="var(--text-3)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
      </svg>
      <h2 id="cobros-section-title" className="mr-auto">Cobros</h2>
      <Link
        to={`/reparaciones/${reparacionId}/resumen`}
        aria-disabled={!cobrosSuccess}
        tabIndex={cobrosSuccess ? undefined : -1}
        onClick={(event) => {
          if (!cobrosSuccess) event.preventDefault();
        }}
        className={`inline-flex min-h-11 items-center gap-1 rounded-lg border border-border-strong bg-surface px-3 py-2 text-[12.5px] font-bold text-text-2 transition sm:min-h-0 sm:px-2.5 sm:py-1 ${cobrosSuccess ? 'hover:border-primary hover:text-primary' : 'pointer-events-none opacity-50'}`}
      >
        Resumen digital
      </Link>
      {soloLectura ? (
        <BotonConMotivo
          onClick={() => onRegistrar()}
          motivo={motivoPlan}
          onMotivo={onMotivo}
          className="inline-flex min-h-11 cursor-not-allowed items-center gap-1 rounded-lg border border-border-strong bg-surface px-3 py-2 text-[12.5px] font-bold text-text-2 opacity-60 sm:min-h-0 sm:px-2.5 sm:py-1"
        >
          Registrar cobro
        </BotonConMotivo>
      ) : (
        <button
          type="button"
          onClick={() => onRegistrar()}
          disabled={
            !cobrosSuccess
            || !cobros
            || cobros.saldo <= 0
            || cobros.requiereRevision
          }
          title={
            cobros?.requiereRevision
              ? 'Revisá el excedente antes de registrar otro cobro'
              : cobrosSuccess && cobros && cobros.saldo <= 0
                ? 'La orden no tiene pendiente de cobro'
                : undefined
          }
          className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-border-strong bg-surface px-3 py-2 text-[12.5px] font-bold text-text-2 transition hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-0 sm:px-2.5 sm:py-1"
        >
          <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
          Registrar cobro
        </button>
      )}
    </div>

    <p className="border-b border-border px-4 py-3 text-[12.5px] leading-relaxed text-text-3 sm:px-5">
      Control opcional de cobros recibidos por fuera de OrdenFix. Los importes reflejan lo registrado por el taller.
    </p>

    <MotivoVisible motivo={motivoVisible} className="m-4 sm:mx-5" />

    {cobrosPending ? (
      <SectionLoader label="cobros" />
    ) : cobrosError ? (
      <div role="alert">
        <ErrorState
          message="No pudimos cargar los cobros."
          onRetry={() => onRetry()}
        />
      </div>
    ) : cobrosSuccess && cobros ? (
      <>
        <div className={`grid gap-px bg-border ${cobros.requiereRevision ? 'grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-4' : 'grid-cols-1 min-[360px]:grid-cols-3'}`}>
          <div className="min-w-0 bg-surface px-3 py-3 text-center sm:px-5">
            <div className="text-[11.5px] text-text-3">Total</div>
            <div className="font-mono text-[15px] font-extrabold [overflow-wrap:anywhere]">{formatMoney(cobros.total)}</div>
          </div>
          <div className="min-w-0 bg-surface px-3 py-3 text-center sm:px-5">
            <div className="text-[11.5px] text-text-3">Cobrado</div>
            <div className="font-mono text-[15px] font-extrabold text-success [overflow-wrap:anywhere]">{formatMoney(cobros.cobrado)}</div>
          </div>
          <div className="min-w-0 bg-surface px-3 py-3 text-center sm:px-5">
            <div className="text-[11.5px] text-text-3">Pendiente de cobro</div>
            <div className={`font-mono text-[15px] font-extrabold [overflow-wrap:anywhere] ${cobros.saldo > 0 ? 'text-warning' : 'text-text-2'}`}>
              {formatMoney(cobros.saldo)}
            </div>
          </div>
          {cobros.requiereRevision && (
            <div className="min-w-0 bg-danger-soft px-3 py-3 text-center sm:px-5">
              <div className="text-[11.5px] font-semibold text-danger-fg">Excedente a revisar</div>
              <div className="font-mono text-[15px] font-extrabold text-danger-fg [overflow-wrap:anywhere]">
                {formatMoney(cobros.excedente)}
              </div>
            </div>
          )}
        </div>

        {cobros.requiereRevision ? (
          <div role="alert" className="border-t border-danger bg-danger-soft px-5 py-2 text-center text-[12.5px] font-bold text-danger-fg">
            {/* Hay excedente cuando el total baja de lo cobrado (por ejemplo, al aprobar un presupuesto más barato). */}
            Se cobraron {formatMoney(cobros.excedente)} más que el total actual.{' '}
            {isAdmin
              ? 'Devolvé la diferencia al cliente, anulá el cobro y registrá de nuevo el importe correcto.'
              : 'Devolvé la diferencia al cliente y pedile a un administrador que anule el cobro para registrarlo de nuevo con el importe correcto.'}
          </div>
        ) : cobros.pagado && cobros.total > 0 ? (
          <div className="border-t border-border bg-success-soft px-5 py-2 text-center text-[12.5px] font-bold text-success">
            Cobro completo registrado
          </div>
        ) : null}

        {cobros.cobros.length === 0 ? (
          <div className="border-t border-border px-5 py-5 text-center text-[13.5px] text-text-3">Sin cobros registrados.</div>
        ) : (
          cobros.cobros.map((c) => {
            const anulado = c.estado === 'ANULADO';
            return (
              <div
                key={c.id}
                className={`group flex flex-wrap items-start gap-3 border-t border-border px-4 py-3 sm:flex-nowrap sm:px-5 ${anulado ? 'bg-surface-2' : ''}`}
              >
                <div className="min-w-0 flex-1 basis-[180px]">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <span className={`text-[14px] font-semibold ${anulado ? 'text-text-2' : ''}`}>
                      {metodoLabel(c.metodo)}
                    </span>
                    {anulado && (
                      <span className="inline-flex rounded-full bg-danger-soft px-2 py-0.5 text-[11px] font-extrabold text-danger-fg">
                        Anulado
                      </span>
                    )}
                  </div>
                  <div className="text-[12px] text-text-3">Registrado el {formatDate(c.fecha)}</div>
                  {c.referencia && (
                    <div className="mt-1 break-all text-[12px] font-semibold text-text-2">
                      Referencia: <span className="font-mono">{c.referencia}</span>
                    </div>
                  )}
                  {c.observaciones && (
                    <div className="mt-1 [overflow-wrap:anywhere] text-[12px] text-text-3">Observación: {c.observaciones}</div>
                  )}
                  {anulado && (
                    <div className="mt-2 rounded-lg border border-border bg-surface px-3 py-2 text-[12px] text-text-2">
                      <div className="font-semibold [overflow-wrap:anywhere]">
                        {c.anuladoAt ? `Anulado el ${formatDateTime(c.anuladoAt)}` : 'Anulado'}
                        {c.anuladoPorNombre ? ` por ${c.anuladoPorNombre}` : ''}
                      </div>
                      <div className="mt-0.5 [overflow-wrap:anywhere]">
                        Motivo: {c.motivoAnulacion?.trim() || 'No informado'}
                      </div>
                    </div>
                  )}
                </div>
                <span className={`shrink-0 font-mono text-[14px] font-bold ${anulado ? 'text-text-3 line-through decoration-danger' : ''}`}>
                  {formatMoney(c.monto)}
                </span>
                {isAdmin && !anulado && (soloLectura ? (
                  <BotonConMotivo
                    aria-label={`Anular cobro de ${formatMoney(c.monto)} del ${formatDate(c.fecha)}`}
                    onClick={() => onAnular(c)}
                    motivo={motivoPlan}
                    onMotivo={onMotivo}
                    className="grid h-11 w-11 shrink-0 cursor-not-allowed place-items-center rounded-lg border border-border-strong bg-surface text-text-2 opacity-60 sm:h-8 sm:w-8"
                  >
                    <svg viewBox="0 0 24 24" width={13} height={13} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />
                    </svg>
                  </BotonConMotivo>
                ) : (
                  <button
                    type="button"
                    aria-label={`Anular cobro de ${formatMoney(c.monto)} del ${formatDate(c.fecha)}`}
                    title="Anular cobro"
                    onClick={() => onAnular(c)}
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-border-strong bg-surface text-text-2 opacity-100 transition hover:border-danger hover:text-danger focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] sm:h-8 sm:w-8 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
                  >
                    <svg viewBox="0 0 24 24" width={13} height={13} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />
                    </svg>
                  </button>
                ))}
              </div>
            );
          })
        )}
      </>
    ) : null}
  </section>

  );
};
