import { FormField } from '../../../components/FormField';
import { MoneyInput } from '../../../components/MoneyInput';
import { inputClass } from '../../../components/ui';
import { METODOS } from '../../../config/cobros';
import type { MetodoPago } from '../../../types';
import { formatMoney } from '../../../utils/format';
import { pagosProbables, REFERENCIA_MAX, VUELTO_MAXIMO } from '../calculos';
import { errorDeTexto, tieneEmojis } from '../../../utils/texto';

interface Props {
  total: number;
  metodo: MetodoPago | null;
  referencia: string;
  pagaCon: number | '';
  onCambiar: (cambio: { metodo?: MetodoPago; referencia?: string; pagaCon?: number | '' }) => void;
}

const Vuelto = ({ total, pagaCon }: { total: number; pagaCon: number | '' }) => {
  const vuelto = pagaCon === '' ? null : pagaCon - total;
  return (
    <p role="status" className="text-[14px] font-semibold text-text-2">
      {vuelto === null || vuelto >= VUELTO_MAXIMO ? null
        : vuelto < 0 ? <>Faltan <strong className="font-mono text-danger-fg">{formatMoney(-vuelto)}</strong></>
          : vuelto === 0 ? 'Paga justo'
            : <>Vuelto <strong className="font-mono text-[18px] text-text">{formatMoney(vuelto)}</strong></>}
    </p>
  );
};

/** Cómo pagó. El medio no viene elegido: uno puesto de antemano se cobra mal sin que nadie lo note. */
export const Pago = ({ total, metodo, referencia, pagaCon, onCambiar }: Props) => (
  <div className="flex flex-col gap-4">
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="mb-1.5 text-[13px] font-bold text-text">¿Cómo te pagó?</legend>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">
        {METODOS.map(({ key, label }) => (
          <label key={key} className="min-w-0 cursor-pointer">
            <input type="radio" name="venta-metodo" className="peer sr-only" checked={metodo === key} onChange={() => onCambiar({ metodo: key })} />
            <span className="flex min-h-11 items-center justify-center rounded-md border border-border-strong bg-surface px-1 text-[13.5px] font-bold text-text-2 transition peer-checked:border-primary peer-checked:bg-primary-soft peer-checked:text-primary-soft-fg peer-focus-visible:ring-[3px] peer-focus-visible:ring-[var(--ring)]">{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
    {metodo === 'EFECTIVO' && (
      <div className="space-y-2">
        <FormField label="¿Con cuánto paga? (opcional)" htmlFor="venta-paga-con">
          <MoneyInput id="venta-paga-con" value={pagaCon} onChange={(valor) => onCambiar({ pagaCon: valor })} />
        </FormField>
        <div className="grid grid-cols-3 gap-2">
          {pagosProbables(total).slice(0, 3).map((pago) => (
            <button
              key={pago}
              type="button"
              aria-pressed={pagaCon === pago}
              onClick={() => onCambiar({ pagaCon: pago })}
              className="min-h-11 touch-manipulation rounded-md border border-border-strong bg-surface px-1 font-mono text-[13px] font-bold text-text-2 transition hover:border-primary hover:text-text focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] aria-pressed:border-primary aria-pressed:text-text sm:min-h-9"
            >
              {formatMoney(pago)}
            </button>
          ))}
        </div>
        <Vuelto total={total} pagaCon={pagaCon} />
      </div>
    )}
    {metodo !== null && metodo !== 'EFECTIVO' && (
      <FormField label="Referencia (opcional)" error={errorDeTexto(referencia, REFERENCIA_MAX)} htmlFor="venta-referencia">
        <input id="venta-referencia" type="text" autoComplete="off" maxLength={REFERENCIA_MAX} value={referencia} onChange={(event) => onCambiar({ referencia: event.target.value })} className={inputClass(tieneEmojis(referencia))} placeholder="Ej: n.º de operación" />
      </FormField>
    )}
  </div>
);
