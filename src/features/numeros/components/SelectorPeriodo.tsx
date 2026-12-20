import { DateRangePicker } from '../../../components/DateRangePicker';
import { SelectorMes } from '../../ganancias/components/SelectorMes';
import type { PeriodoControl } from '../usePeriodoNumeros';

const botonTexto = 'inline-flex min-h-11 touch-manipulation items-center justify-center rounded-md px-3 text-[13px] font-bold text-primary transition hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]';

/**
 * One period control for both tabs: arrow, month, arrow, calendar. From `sm` up it is one row;
 * at 320 px it wraps without overflowing.
 */
export const SelectorPeriodo = ({ periodo }: { periodo: PeriodoControl }) => {
  const { mes, actual, rango, irAlAnterior, irAlSiguiente, elegirRango, irAlMes, irAHoy } = periodo;
  return (
    <div className="flex w-full flex-wrap items-center gap-x-2 gap-y-3 sm:w-auto sm:flex-nowrap">
      <SelectorMes mes={mes} actual={actual} rango={rango} onAnterior={irAlAnterior} onSiguiente={irAlSiguiente} />
      {/* The calendar and "Hoy" are one row of the period control, also on the phone. */}
      <div className="flex w-full items-center gap-2 sm:w-auto">
        <DateRangePicker
          label="Período"
          value={rango ?? { desde: '', hasta: '' }}
          onApply={elegirRango}
          onClear={() => irAlMes(mes)}
          className="min-w-0 flex-1 sm:flex-none"
        />
        <button type="button" onClick={irAHoy} aria-label="Ver solo hoy" className={`${botonTexto} shrink-0`}>Hoy</button>
      </div>
      {rango && <button type="button" onClick={() => irAlMes(mes)} className={`${botonTexto} w-full sm:w-auto`}>Volver al mes</button>}
    </div>
  );
};
