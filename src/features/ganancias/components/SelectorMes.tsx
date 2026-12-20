import { card } from '../../../components/ui';
import { formatPeriod } from '../../../utils/formatPeriod';
import { PRIMER_MES, etiquetaMes, mesAnterior, mesSiguiente, nombreMes, nombreMesCapitalizado } from '../mes';

interface Props {
  mes: string;
  actual: string;
  onAnterior: () => void;
  onSiguiente: () => void;
  /** Rango de días elegido: pasa a ser el título y `mes` es el mes donde termina. */
  rango?: { desde: string; hasta: string };
}

const boton = 'grid h-11 w-11 shrink-0 touch-manipulation place-items-center rounded-md border border-border-strong bg-surface text-text transition hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-surface';

const Chevron = ({ direccion }: { direccion: 'izquierda' | 'derecha' }) => (
  <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={direccion === 'izquierda' ? 'm15 18-6-6 6-6' : 'm9 18 6-6-6-6'} />
  </svg>
);

/** Mes visible con botones a los lados. El motivo de un botón apagado se lee en pantalla. */
export const SelectorMes = ({ mes, actual, onAnterior, onSiguiente, rango }: Props) => {
  const sinAnterior = mes <= PRIMER_MES;
  const sinSiguiente = mes >= actual;
  const motivo = sinSiguiente
    ? rango
      ? 'El período termina en el mes en curso: todavía no hay un mes siguiente.'
      : `${nombreMesCapitalizado(mes)} es el mes en curso: todavía no hay un mes siguiente.`
    : sinAnterior
      ? 'Los datos empiezan en enero de 2020.'
      : null;

  return (
    // Tarjeta propia en el celular; desde `lg` es una herramienta más de la barra, al lado del título.
    <div className={`${card} w-full p-3 sm:p-4 lg:flex lg:items-center lg:gap-4 lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none`}>
      <div role="group" aria-label="Elegir mes" className="flex items-center justify-between gap-3 lg:shrink-0">
        <button
          type="button"
          className={boton}
          disabled={sinAnterior}
          aria-describedby={sinAnterior ? 'motivo-mes' : undefined}
          aria-label={sinAnterior ? 'Mes anterior' : `Mes anterior: ${nombreMes(mesAnterior(mes))}`}
          onClick={onAnterior}
        >
          <Chevron direccion="izquierda" />
        </button>
        <h2 aria-live="polite" className={`min-w-0 text-center text-[18px] font-extrabold tracking-tight text-text ${rango ? 'lg:min-w-[170px]' : 'lg:w-[170px]'}`}>
          {rango ? formatPeriod(rango.desde, rango.hasta) : etiquetaMes(mes)}
        </h2>
        <button
          type="button"
          className={boton}
          disabled={sinSiguiente}
          aria-describedby={sinSiguiente ? 'motivo-mes' : undefined}
          aria-label={sinSiguiente ? 'Mes siguiente' : `Mes siguiente: ${nombreMes(mesSiguiente(mes))}`}
          onClick={onSiguiente}
        >
          <Chevron direccion="derecha" />
        </button>
      </div>
      {motivo && <p id="motivo-mes" className="mt-2 text-center text-[12.5px] text-text-3 lg:mt-0 lg:text-left">{motivo}</p>}
    </div>
  );
};
