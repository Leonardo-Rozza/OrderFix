import { useId } from 'react';
import { Tooltip } from '../../../components/Tooltip';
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

const clase = 'grid h-11 w-11 shrink-0 touch-manipulation place-items-center rounded-btn border border-border-strong bg-surface text-text transition hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-surface';

const Chevron = ({ direccion }: { direccion: 'izquierda' | 'derecha' }) => (
  <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={direccion === 'izquierda' ? 'm15 18-6-6 6-6' : 'm9 18 6-6-6-6'} />
  </svg>
);

/** Una flecha apagada explica por qué: con el mouse en un tooltip, y para lectores de pantalla como descripción. */
const Flecha = ({ direccion, etiqueta, motivo, onClick }: {
  direccion: 'izquierda' | 'derecha';
  etiqueta: string;
  motivo: string | null;
  onClick: () => void;
}) => {
  const motivoId = useId();
  const boton = (
    <button
      type="button"
      className={clase}
      disabled={motivo !== null}
      aria-label={etiqueta}
      aria-describedby={motivo !== null ? motivoId : undefined}
      onClick={onClick}
    >
      <Chevron direccion={direccion} />
    </button>
  );
  if (motivo === null) return boton;
  return (
    <Tooltip content={motivo}>
      {(trigger) => (
        // Un botón apagado no recibe el mouse: el tooltip cuelga del contenedor.
        <span
          className="inline-flex shrink-0"
          onPointerEnter={trigger.onPointerEnter}
          onPointerLeave={trigger.onPointerLeave}
          onPointerDown={trigger.onPointerDown}
        >
          {boton}
          <span id={motivoId} className="sr-only">{motivo}</span>
        </span>
      )}
    </Tooltip>
  );
};

/** Flecha, mes (o rango) y flecha en una fila. El motivo de una flecha apagada no ocupa lugar en pantalla. */
export const SelectorMes = ({ mes, actual, onAnterior, onSiguiente, rango }: Props) => {
  const sinAnterior = mes <= PRIMER_MES;
  const sinSiguiente = mes >= actual;
  const motivoSiguiente = sinSiguiente
    ? rango
      ? 'El período termina en el mes en curso: todavía no hay un mes siguiente.'
      : `${nombreMesCapitalizado(mes)} es el mes en curso: todavía no hay un mes siguiente.`
    : null;
  const motivoAnterior = sinAnterior ? 'Los datos empiezan en enero de 2020.' : null;

  return (
    <div role="group" aria-label="Elegir mes" className="flex items-center gap-2">
      <Flecha
        direccion="izquierda"
        etiqueta={sinAnterior ? 'Mes anterior' : `Mes anterior: ${nombreMes(mesAnterior(mes))}`}
        motivo={motivoAnterior}
        onClick={onAnterior}
      />
      <h2 aria-live="polite" className="min-w-[150px] text-center text-[18px] font-extrabold tracking-tight text-text sm:min-w-[170px]">
        {rango ? formatPeriod(rango.desde, rango.hasta) : etiquetaMes(mes)}
      </h2>
      <Flecha
        direccion="derecha"
        etiqueta={sinSiguiente ? 'Mes siguiente' : `Mes siguiente: ${nombreMes(mesSiguiente(mes))}`}
        motivo={motivoSiguiente}
        onClick={onSiguiente}
      />
    </div>
  );
};
