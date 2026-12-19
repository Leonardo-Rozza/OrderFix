import { card } from '../../../components/ui';
import { PRIMER_MES, etiquetaMes, mesAnterior, mesSiguiente, nombreMes, nombreMesCapitalizado } from '../mes';

interface Props {
  mes: string;
  actual: string;
  onChange: (mes: string) => void;
}

const boton = 'grid h-11 w-11 shrink-0 touch-manipulation place-items-center rounded-lg border border-border-strong bg-surface text-text transition hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-surface';

const Chevron = ({ direccion }: { direccion: 'izquierda' | 'derecha' }) => (
  <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={direccion === 'izquierda' ? 'm15 18-6-6 6-6' : 'm9 18 6-6-6-6'} />
  </svg>
);

/** Mes visible con botones a los lados. El motivo de un botón apagado se lee en pantalla. */
export const SelectorMes = ({ mes, actual, onChange }: Props) => {
  const sinAnterior = mes <= PRIMER_MES;
  const sinSiguiente = mes >= actual;
  const motivo = sinSiguiente
    ? `${nombreMesCapitalizado(mes)} es el mes en curso: todavía no hay un mes siguiente.`
    : sinAnterior
      ? 'Los datos empiezan en enero de 2020.'
      : null;

  return (
    <div className={`${card} p-3 sm:p-4`}>
      <div role="group" aria-label="Elegir mes" className="flex items-center justify-between gap-3">
        <button
          type="button"
          className={boton}
          disabled={sinAnterior}
          aria-describedby={sinAnterior ? 'motivo-mes' : undefined}
          aria-label={sinAnterior ? 'Mes anterior' : `Mes anterior: ${nombreMes(mesAnterior(mes))}`}
          onClick={() => onChange(mesAnterior(mes))}
        >
          <Chevron direccion="izquierda" />
        </button>
        <h2 aria-live="polite" className="min-w-0 text-center text-[18px] font-extrabold tracking-tight text-text">
          {etiquetaMes(mes)}
        </h2>
        <button
          type="button"
          className={boton}
          disabled={sinSiguiente}
          aria-describedby={sinSiguiente ? 'motivo-mes' : undefined}
          aria-label={sinSiguiente ? 'Mes siguiente' : `Mes siguiente: ${nombreMes(mesSiguiente(mes))}`}
          onClick={() => onChange(mesSiguiente(mes))}
        >
          <Chevron direccion="derecha" />
        </button>
      </div>
      {motivo && <p id="motivo-mes" className="mt-2 text-center text-[12.5px] text-text-3">{motivo}</p>}
    </div>
  );
};
