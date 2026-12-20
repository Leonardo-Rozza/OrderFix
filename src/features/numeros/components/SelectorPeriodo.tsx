import { DateRangePicker } from '../../../components/DateRangePicker';
import { SelectorMes } from '../../ganancias/components/SelectorMes';
import type { PeriodoControl } from '../usePeriodoNumeros';

const botonTexto = 'inline-flex min-h-11 touch-manipulation items-center justify-center rounded-md px-3 text-[13px] font-bold text-primary transition hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] w-full sm:w-auto';

/**
 * One period control for both tabs: arrow, month, arrow, calendar. From `sm` up it is one row;
 * at 320 px it wraps without overflowing.
 */
export const SelectorPeriodo = ({ periodo }: { periodo: PeriodoControl }) => {
  const { mes, actual, rango, irAlAnterior, irAlSiguiente, elegirRango, irAlMes, irAHoy } = periodo;
  return (
    <div className="flex w-full flex-wrap items-center gap-x-2 gap-y-3 sm:w-auto sm:flex-nowrap">
      <SelectorMes mes={mes} actual={actual} rango={rango} onAnterior={irAlAnterior} onSiguiente={irAlSiguiente} />
      <DateRangePicker
        label="Período"
        value={rango ?? { desde: '', hasta: '' }}
        onApply={elegirRango}
        onClear={() => irAlMes(mes)}
        className="w-full sm:w-auto"
      />
      <button type="button" onClick={irAHoy} className={botonTexto}>Hoy</button>
      {rango && <button type="button" onClick={() => irAlMes(mes)} className={botonTexto}>Volver al mes</button>}
    </div>
  );
};
