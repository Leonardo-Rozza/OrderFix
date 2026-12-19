import { useId, useState, type Ref } from 'react';
import { MoneyInput } from './MoneyInput';
import { textoConversion } from '../utils/precios';
import type { DolarEnUso } from '../types';

export type MonedaCosto = 'ARS' | 'USD';
export type EstadoDolar = 'cargando' | 'error' | 'listo';

interface Props {
  id: string;
  name?: string;
  moneda: MonedaCosto;
  onMonedaChange: (moneda: MonedaCosto) => void;
  /** Importe escrito, en la moneda elegida. */
  value: number | '' | undefined;
  onChange: (value: number | '') => void;
  onBlur?: () => void;
  inputRef?: Ref<HTMLInputElement>;
  hasError?: boolean;
  /** Dólar en uso; null = no hay ninguno. */
  dolar: DolarEnUso | null | undefined;
  estadoDolar: EstadoDolar;
  /** Abre la configuración para cargar un dólar propio cuando no hay cotización. */
  onConfigurarDolar?: () => void;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
  'aria-required'?: boolean;
}

const opcion =
  'min-h-11 min-w-0 flex-1 touch-manipulation rounded-md px-2 py-2 text-[13px] font-bold transition focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-0';

const vacio = (value: number | '' | undefined) => value === '' || value === undefined || Number.isNaN(value);

/**
 * Costo con un interruptor $ / US$. En dólares muestra a cuánto equivale con el dólar en uso y su fecha.
 * Cambiar de moneda borra el importe y lo avisa: el mismo número en otra moneda es otro costo.
 */
export const CostoConMoneda = ({
  id,
  name,
  moneda,
  onMonedaChange,
  value,
  onChange,
  onBlur,
  inputRef,
  hasError,
  dolar,
  estadoDolar,
  onConfigurarDolar,
  ...aria
}: Props) => {
  const razonId = useId();
  const [aviso, setAviso] = useState<string | null>(null);
  const sinDolar = !dolar;
  // Un artículo ya cargado en dólares se puede seguir editando aunque falte la cotización.
  const dolaresApagado = moneda !== 'USD' && sinDolar;

  const elegir = (siguiente: MonedaCosto) => {
    if (siguiente === moneda) return;
    if (!vacio(value)) {
      onChange('');
      setAviso(siguiente === 'USD' ? 'Pasaste a dólares: escribí el costo en US$.' : 'Pasaste a pesos: escribí el costo en $.');
    } else {
      setAviso(null);
    }
    onMonedaChange(siguiente);
  };

  const razon = !dolaresApagado
    ? null
    : estadoDolar === 'cargando'
      ? 'Estamos buscando la cotización del dólar…'
      : estadoDolar === 'error'
        ? 'No pudimos leer la cotización del dólar. Probá de nuevo en un rato.'
        : 'Todavía no hay cotización del dólar. Cargá tu propio dólar para poder usar US$.';

  const equivalencia = moneda === 'USD' && dolar && !vacio(value) && typeof value === 'number'
    ? textoConversion(value, dolar)
    : null;
  const describedBy = [razon ? razonId : '', aria['aria-describedby']].filter(Boolean).join(' ') || undefined;

  return (
    <div className="min-w-0 space-y-2">
      <div className="flex rounded-lg bg-surface-3 p-1" role="group" aria-label="Moneda del costo">
        {([['ARS', '$ Pesos'], ['USD', 'US$ Dólares']] as const).map(([valor, etiqueta]) => (
          <button
            key={valor}
            type="button"
            aria-pressed={moneda === valor}
            disabled={valor === 'USD' && dolaresApagado}
            aria-describedby={valor === 'USD' && razon ? razonId : undefined}
            onClick={() => elegir(valor)}
            className={`${opcion} ${moneda === valor ? 'bg-surface text-text shadow-sm' : 'text-text-2'}`}
          >
            {etiqueta}
          </button>
        ))}
      </div>

      {razon && (
        <div id={razonId} className="space-y-2 rounded-lg bg-surface-2 px-3 py-2.5 text-[12.5px] text-text-2">
          <p>{razon}</p>
          {estadoDolar === 'listo' && onConfigurarDolar && (
            <button
              type="button"
              onClick={onConfigurarDolar}
              className="inline-flex min-h-11 touch-manipulation items-center rounded-md border border-border-strong bg-surface px-3 text-[13px] font-bold text-text transition hover:bg-surface-3 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] sm:min-h-0 sm:py-1.5"
            >
              Cargar mi dólar
            </button>
          )}
        </div>
      )}

      <MoneyInput
        ref={inputRef}
        id={id}
        name={name}
        cents
        currency={moneda}
        value={value}
        onChange={(siguiente) => {
          setAviso(null);
          onChange(siguiente);
        }}
        onBlur={onBlur}
        hasError={hasError}
        aria-invalid={aria['aria-invalid']}
        aria-required={aria['aria-required']}
        aria-describedby={describedBy}
      />

      {aviso && <p role="status" className="text-[12.5px] text-text-3">{aviso}</p>}
      {equivalencia && <p className="text-[12.5px] font-semibold text-text-2">{equivalencia}</p>}
    </div>
  );
};
