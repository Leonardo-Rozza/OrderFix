import { useState } from 'react';
import { EnteroInput } from '../../../components/CampoFiltrado';
import { MoneyInput } from '../../../components/MoneyInput';
import { formatMoney } from '../../../utils/format';
import type { LineaVenta } from '../../../store/cuentaVenta.store';
import { subtotalDe } from '../calculos';

interface Props {
  linea: LineaVenta;
  /** Ya se intentó cobrar: se marca también lo que falta completar. */
  intento: boolean;
  onCambiar: (cambio: { cantidad?: number; precio?: number | '' }) => void;
  onQuitar: () => void;
  onCorregirStock: () => void;
}

const boton = 'grid h-11 w-11 shrink-0 touch-manipulation place-items-center text-[18px] font-bold text-text-2 transition hover:text-text focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:opacity-40';
const enlace = 'inline-flex min-h-11 touch-manipulation items-center text-[13px] font-bold text-primary underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] sm:min-h-8';

const Cantidad = ({ nombre, cantidad, onCambiar }: { nombre: string; cantidad: number; onCambiar: (cantidad: number) => void }) => {
  // Mientras se escribe el campo puede quedar vacío; al salir vuelve a mostrar la cantidad vigente.
  const [borrador, setBorrador] = useState<string | null>(null);
  return (
    <div className="flex items-center rounded-md border border-border-strong bg-surface">
      <button type="button" className={boton} aria-label={`Uno menos de ${nombre}`} disabled={cantidad <= 1} onClick={() => onCambiar(cantidad - 1)}>−</button>
      <EnteroInput
        digitos={4}
        compacto
        aria-label={`Cantidad de ${nombre}`}
        value={borrador ?? String(cantidad)}
        onChange={(event) => {
          const digitos = event.target.value;
          setBorrador(digitos === '' ? '' : null);
          if (digitos) onCambiar(Number(digitos));
        }}
        onFocus={(event) => event.target.select()}
        onBlur={() => setBorrador(null)}
        className="h-11 w-10 bg-transparent text-center font-mono text-base font-bold outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] sm:text-[14px]"
      />
      <button type="button" className={boton} aria-label={`Uno más de ${nombre}`} onClick={() => onCambiar(cantidad + 1)}>+</button>
    </div>
  );
};

/** Un renglón de la cuenta, con lo que haya que corregir explicado ahí mismo. */
export const LineaCuenta = ({ linea, intento, onCambiar, onQuitar, onCorregirStock }: Props) => {
  const { nombre, cantidad, precio, stock, archivado } = linea;
  const faltaStock = !archivado && stock !== null && cantidad > stock;
  const faltaPrecio = intento && !precio;
  return (
    <div role="group" aria-label={nombre} className="space-y-2 border-b border-border py-3 last:border-0">
      <div className="flex items-start justify-between gap-2">
        <span className="min-w-0 pt-0.5 text-[14px] font-bold leading-snug [overflow-wrap:anywhere]">{nombre}</span>
        <button type="button" onClick={onQuitar} aria-label={`Quitar ${nombre}`} className="-mr-2 -mt-2 grid h-11 w-11 shrink-0 touch-manipulation place-items-center rounded-full text-text-3 transition hover:text-danger-fg focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]">
          <svg viewBox="0 0 24 24" width={17} height={17} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
        </button>
      </div>
      <div className="flex items-start gap-2">
        <Cantidad nombre={nombre} cantidad={cantidad} onCambiar={(nueva) => onCambiar({ cantidad: nueva })} />
        <div className="min-w-0 flex-1">
          <MoneyInput aria-label={`Precio de ${nombre}`} cents value={precio} onChange={(nuevo) => onCambiar({ precio: nuevo })} hasError={faltaPrecio} className="h-11" />
        </div>
      </div>
      {cantidad > 1 && !!precio && (
        <p className="text-right text-[12.5px] text-text-3">{cantidad} × {formatMoney(precio)} = <span className="font-mono font-bold text-text-2">{formatMoney(subtotalDe(linea))}</span></p>
      )}
      {faltaPrecio && <p className="text-[12.5px] font-semibold text-danger-fg">Poné el precio.</p>}
      {archivado && (
        <p className="text-[12.5px] font-semibold text-danger-fg">Lo archivaron. Quitalo de la cuenta o reactivalo en Inventario.</p>
      )}
      {faltaStock && (
        <div className="rounded-lg bg-warning-soft px-3 py-2 text-[12.5px] font-semibold text-warning">
          <p>{stock <= 0 ? 'No queda stock.' : stock === 1 ? 'Queda 1 en stock.' : `Quedan ${stock} en stock.`} Si lo tenés en la mano, corregí el stock y seguí.</p>
          <div className="flex flex-wrap gap-x-4">
            <button type="button" className={enlace} onClick={onCorregirStock} aria-label={`Corregir stock de ${nombre}`}>Corregir stock</button>
            {stock > 0 && <button type="button" className={enlace} onClick={() => onCambiar({ cantidad: stock })}>Dejar {stock}</button>}
          </div>
        </div>
      )}
    </div>
  );
};
