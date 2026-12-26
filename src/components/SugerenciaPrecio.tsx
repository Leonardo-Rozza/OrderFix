import { cuantoCambia, formatPesos, precioSugerido } from '../utils/precios';

interface Props {
  /** Costo en pesos que se está escribiendo; null si falta. */
  costo: number | null;
  /** Porcentaje del taller. null = sin definir; undefined = todavía no se sabe (no se muestra nada). */
  recargo: number | null | undefined;
  /** El guardado: dice cuánto cambiaría. */
  precioActual?: number;
  onUsar: (precio: number) => void;
  /** Abre la configuración para definir el recargo. */
  onDefinir: () => void;
}

const porcentaje = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 });

const boton =
  'inline-flex min-h-11 touch-manipulation items-center justify-center rounded-btn border border-border-strong bg-surface px-3 text-[13px] font-bold text-text transition hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] sm:min-h-0 sm:py-1.5';

/** Debajo del precio de venta: lo que conviene cobrar según el costo. Nunca lo aplica solo. */
export const SugerenciaPrecio = ({ costo, recargo, precioActual, onUsar, onDefinir }: Props) => {
  if (recargo === undefined) return null;

  if (recargo === null) {
    return (
      <div className="flex flex-col items-start gap-2 rounded-lg bg-surface-2 px-3 py-2.5 text-[12.5px] text-text-2">
        <p>Todavía no definiste cuánto le sumás al costo, así que no podemos sugerirte un precio.</p>
        <button type="button" onClick={onDefinir} className={boton}>Definirlo</button>
      </div>
    );
  }

  const sugerido = precioSugerido(costo, recargo);
  if (sugerido === null) {
    return <p className="text-[12.5px] text-text-3">Cargá el costo y te sugerimos un precio.</p>;
  }

  const cambio = precioActual === undefined || precioActual === sugerido ? null : cuantoCambia(precioActual, sugerido);

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg bg-surface-2 px-3 py-2.5">
      <p className="min-w-0 flex-1 text-[12.5px] font-semibold text-text-2">
        Precio sugerido: {formatPesos(sugerido)} (costo + {porcentaje.format(recargo)} %)
        {cambio && <span className="block font-normal">{sugerido > precioActual! ? 'Sube' : 'Baja'} el actual un {cambio}</span>}
      </p>
      <button type="button" onClick={() => onUsar(sugerido)} className={boton}>Usar</button>
    </div>
  );
};
