import { useState } from 'react';
import { CostoConMoneda, type MonedaCosto } from './CostoConMoneda';
import { FormField } from './FormField';
import { PreciosConfigModal } from './PreciosConfigModal';
import { SugerenciaPrecio } from './SugerenciaPrecio';
import { useConfigPrecios } from '../hooks/useConfigPrecios';
import { cuantoCambia, dolaresAPesos, formatPesos, precioSugerido } from '../utils/precios';

export interface CostoEscrito {
  valor: number | '';
  moneda: MonedaCosto;
}

interface Props {
  /** Precio de venta de hoy. */
  precio: number;
  costo: CostoEscrito;
  onCostoChange: (costo: CostoEscrito) => void;
  /** Es distinto del guardado: recién ahí se habla del precio de venta. */
  cambio: boolean;
  cambiarPrecio: boolean;
  onCambiarPrecio: (cambiar: boolean) => void;
  error?: string;
}

/** Al sumar stock: cuánto costó cada uno (arranca con el último costo) y si el precio de venta lo acompaña. */
export const CostoDeEntrada = ({ precio, costo, onCostoChange, cambio, cambiarPrecio, onCambiarPrecio, error }: Props) => {
  const { dolar, recargo, estadoDolar } = useConfigPrecios(true);
  const [configAbierta, setConfigAbierta] = useState(false);
  const enPesos = costo.valor === '' ? null
    : costo.moneda === 'USD' ? (dolar ? dolaresAPesos(costo.valor, dolar.valor) : null) : costo.valor;
  const sugerido = precioSugerido(enPesos, recargo);
  const suba = sugerido === null ? null : cuantoCambia(precio, sugerido);

  return (
    <>
      <FormField label="¿Cuánto te costó cada uno?" error={error} htmlFor="costo-entrada">
        {(accessibility) => (
          <>
            <CostoConMoneda
              id="costo-entrada"
              moneda={costo.moneda}
              onMonedaChange={(moneda) => onCostoChange({ valor: '', moneda })}
              value={costo.valor}
              onChange={(valor) => onCostoChange({ ...costo, valor })}
              hasError={!!error}
              dolar={dolar}
              estadoDolar={estadoDolar}
              onConfigurarDolar={() => setConfigAbierta(true)}
              aria-invalid={accessibility['aria-invalid']}
              aria-describedby={['costo-entrada-ayuda', accessibility['aria-describedby']].filter(Boolean).join(' ')}
            />
            <p id="costo-entrada-ayuda" className="text-[12.5px] text-text-3">Es opcional. Si no cambió, dejalo como está.</p>
          </>
        )}
      </FormField>
      {cambio && recargo === null && (
        <SugerenciaPrecio costo={enPesos} recargo={null} onUsar={() => undefined} onDefinir={() => setConfigAbierta(true)} />
      )}
      {/* El sugerido solo sube el precio: quien ya vende más caro perdería margen sin darse cuenta. */}
      {cambio && sugerido !== null && sugerido < precio && (
        <p className="rounded-lg bg-surface-2 px-3 py-2.5 text-[13px] text-text-2">
          Tu precio de {formatPesos(precio)} ya supera el sugerido ({formatPesos(sugerido)}): queda como está.
        </p>
      )}
      {cambio && sugerido !== null && sugerido > precio && (
        <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg bg-surface-2 px-3 py-2.5">
          <input
            type="checkbox"
            checked={cambiarPrecio}
            onChange={(event) => onCambiarPrecio(event.target.checked)}
            className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--primary)]"
          />
          <span className="min-w-0 text-[13px] text-text-2">
            <span className="block font-bold text-text">Subir también el precio de venta{suba && ` un ${suba}`}</span>
            <span className="block">De {formatPesos(precio)} a {formatPesos(sugerido)}, el sugerido. Recordamos lo que elijas para los próximos.</span>
          </span>
        </label>
      )}
      <PreciosConfigModal isOpen={configAbierta} onClose={() => setConfigAbierta(false)} />
    </>
  );
};
