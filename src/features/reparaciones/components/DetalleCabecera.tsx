import { EstadoBadge } from '../../../components/EstadoBadge';
import { PagoChip } from '../../../components/PagoChip';
import { card } from '../../../components/ui';
import { RIESGO_CUENTA_MSG } from '../../../config/ingreso';
import { formatDate } from '../../../utils/format';
import { tipoEquipoLabel } from '../../equipos';
import { equipoLabel, ordenLabel } from '../reparacion';
import type { Reparacion } from '../types';

interface Props {
  reparacion: Reparacion;
  onVerOrigen: (reparacionId: number) => void;
}

/** Título de la orden (equipo, número, estado, pago, problema) y la alerta de cuenta sin credenciales. */
export const DetalleCabecera = ({ reparacion: rep, onVerOrigen }: Props) => {
  const equipoNombre = equipoLabel(rep);
  const origenId = rep.reparacionOrigenId;

  return (
    <>
      <div className={`${card} p-5`}>
        <div className="flex flex-wrap items-center gap-3.5">
          <span className="grid h-14 w-14 flex-shrink-0 place-items-center rounded-2xl bg-surface-3 text-text-2">
            <svg viewBox="0 0 24 24" width={28} height={28} fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
              <rect x="6" y="2" width="12" height="20" rx="2.5" />
              <path d="M11 18h2" />
            </svg>
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-[22px] font-extrabold tracking-tight">{equipoNombre}</span>
              <span className="whitespace-nowrap rounded-md bg-surface-3 px-2 py-0.5 font-mono text-[12px] font-bold text-text-3">{ordenLabel(rep)}</span>
              {rep.esGarantia && (
                <span className="rounded-md bg-primary-soft px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-primary-soft-fg">
                  Garantía
                </span>
              )}
            </div>
            <div className="mt-0.5 text-[14px] text-text-2">
              {tipoEquipoLabel(rep.equipoTipo)} · Ingresó el {formatDate(rep.fechaIngreso)}
              {rep.esGarantia && origenId && (
                <>
                  {' · '}
                  <button
                    type="button"
                    onClick={() => onVerOrigen(origenId)}
                    className="font-bold text-primary hover:underline"
                  >
                    Ver reparación original →
                  </button>
                </>
              )}
            </div>
          </div>
          {/* Mobile: fila propia bajo el título para que el título y la meta usen todo el ancho. */}
          <div className="flex w-full flex-row flex-wrap items-center gap-1.5 sm:w-auto sm:flex-col sm:items-end">
            <EstadoBadge estado={rep.estado} size="md" />
            <PagoChip
              estado={rep.estado}
              estadoPago={rep.estadoPago}
              saldo={rep.saldo}
              excedente={rep.excedente}
              requiereRevision={rep.requiereRevision}
            />
          </div>
        </div>

        <div className="mt-4 border-t border-border pt-4">
          <div className="mb-1.5 text-[12px] font-extrabold uppercase tracking-wide text-text-3">Problema reportado</div>
          <div className="text-[15px] leading-relaxed">{rep.descripcionProblema}</div>
        </div>
      </div>

      {/* Bandera roja: cuenta activa sin credenciales (derivada por el backend) */}
      {rep.riesgoCuentaSinCredenciales && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-danger bg-danger-soft p-4 text-[13.5px] font-semibold text-danger-fg">
          <svg viewBox="0 0 24 24" width={19} height={19} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0">
            <path d="M12 9v4m0 4h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
          </svg>
          {RIESGO_CUENTA_MSG}
        </div>
      )}
    </>
  );
};
