import { card } from '../../../components/ui';
import { formatMoney } from '../../../utils/format';
import { esEditable } from '../reparacion';
import type { Reparacion, RepuestoSinCosto } from '../types';

interface Props {
  reparacion: Reparacion;
  onCargarCosto: (repuesto: RepuestoSinCosto) => void;
}

const faltantes = (n: number) => (n === 1
  ? 'Falta el costo de 1 repuesto para calcular la ganancia.'
  : `Faltan los costos de ${n} repuestos para calcular la ganancia.`);

const nota = 'text-[12.5px] leading-relaxed text-text-3';

/** Ganancia de la reparación: solo para administradores, y solo si el backend la manda. */
export const GananciaCard = ({ reparacion: rep, onCargarCosto }: Props) => {
  const g = rep.ganancia;
  if (!g) return null;

  const sinPrecio = rep.precioFinal == null && rep.precioEstimado == null && g.total === 0;
  const sinCostos = g.ganancia === null;
  const perdida = g.ganancia !== null && g.ganancia < 0;
  const saldo = rep.saldo ?? 0;

  return (
    <section className={`${card} p-5`} aria-labelledby="ganancia-titulo">
      <h2 id="ganancia-titulo" className="text-[12px] font-extrabold uppercase tracking-wide text-text-3">Ganancia</h2>

      {sinPrecio ? (
        <p className="mt-2 text-[13.5px] text-text-2">Cargá un precio para ver la ganancia.</p>
      ) : (
        <>
          <div className="mt-3 flex flex-col gap-2.5">
            <div className="flex justify-between gap-3 text-[13.5px]">
              <span className="text-text-2">Total a cobrar</span>
              <span className="font-mono font-bold">{formatMoney(g.total)}</span>
            </div>
            {/* Con costos sin cargar la suma sería parcial: se oculta para que nadie la tome por el costo real. */}
            {!sinCostos && (
              <div className="flex justify-between gap-3 text-[13.5px]">
                <span className="text-text-2">Costo de repuestos</span>
                <span className="font-mono font-bold">{formatMoney(g.costoRepuestos)}</span>
              </div>
            )}
            {g.ganancia !== null && (
              <div
                data-testid="ganancia-resultado"
                className={`flex justify-between gap-3 border-t border-border pt-2.5 ${perdida ? 'text-danger-fg' : ''}`}
              >
                <span className="text-[13.5px] font-semibold">{perdida ? 'Pérdida' : 'Ganancia'}</span>
                <span className={`font-mono text-[16px] font-extrabold ${perdida ? '' : 'text-primary'}`}>
                  {formatMoney(Math.abs(g.ganancia))}
                </span>
              </div>
            )}
          </div>

          {sinCostos && (
            <div className="mt-3">
              <p className="text-[13px] font-semibold text-text-2">{faltantes(g.repuestosSinCosto.length)}</p>
              <ul className="mt-2 flex flex-col gap-2">
                {g.repuestosSinCosto.map((repuesto) => (
                  <li key={repuesto.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
                    <span className="min-w-0 break-words text-[13px] text-text">
                      <span className="font-semibold">{repuesto.nombre}</span>
                      {repuesto.cantidad > 1 && <span className="text-text-3"> × {repuesto.cantidad}</span>}
                    </span>
                    <button
                      type="button"
                      onClick={() => onCargarCosto(repuesto)}
                      aria-label={`Cargar costo de ${repuesto.nombre}`}
                      className="inline-flex min-h-11 touch-manipulation items-center rounded-btn border border-border-strong bg-surface px-3 py-1 text-[12.5px] font-bold text-text-2 transition hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] sm:min-h-0"
                    >
                      Cargar costo
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {!sinCostos && esEditable(rep) && (
            <p className={`mt-3 ${nota}`}>Estimada: puede cambiar hasta que cierres la reparación.</p>
          )}
          {!sinCostos && saldo > 0 && <p className={`mt-1 ${nota}`}>Todavía falta cobrar {formatMoney(saldo)}.</p>}
        </>
      )}

      <p className={`mt-3 border-t border-border pt-2.5 text-[12px] leading-relaxed text-text-3`}>
        Solo la ven los administradores. No incluye gastos fijos como alquiler o sueldos.
      </p>
    </section>
  );
};
