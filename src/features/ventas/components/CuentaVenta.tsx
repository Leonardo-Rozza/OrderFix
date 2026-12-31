import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { btnGhost, btnPrimary } from '../../../components/ui';
import { metodoLabel } from '../../../config/cobros';
import { cuentaVentaStore, type LineaVenta, type VentaCobrada } from '../../../store/cuentaVenta.store';
import { formatMoney } from '../../../utils/format';
import { totalDe, VUELTO_MAXIMO } from '../calculos';
import { LineaCuenta } from './LineaCuenta';
import { Pago } from './Pago';
import { tieneEmojis } from '../../../utils/texto';

/** Por qué no se cobró. `conflicto`: esa cuenta ya es una venta, con otros datos. */
export type ErrorCobro = { tipo: 'mensaje'; texto: string } | { tipo: 'conflicto'; numero: number | null };

interface Props {
  cobrando: boolean;
  deshaciendo: boolean;
  error: ErrorCobro | null;
  aviso: string | null;
  onCobrar: (vuelto: number) => void;
  onDeshacer: () => void;
  onVaciar: () => void;
  onCorregirStock: (linea: LineaVenta) => void;
  /** Solo en el celular, donde la cuenta es una ventana que hay que cerrar. */
  onListo?: () => void;
}

const alerta = 'rounded-lg border border-danger/30 bg-danger-soft px-3 py-2.5 text-[13px] font-semibold text-danger-fg';

const Cobrada = ({ ultima, deshaciendo, error, onDeshacer, onListo }: { ultima: VentaCobrada } & Pick<Props, 'deshaciendo' | 'error' | 'onDeshacer' | 'onListo'>) => {
  const titulo = useRef<HTMLHeadingElement>(null);
  // El foco va al resultado para que un lector de pantalla también diga el vuelto.
  useEffect(() => { titulo.current?.focus({ preventScroll: true }); }, []);
  const { venta, vuelto } = ultima;
  return (
    <div className="space-y-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div className="rounded-xl bg-success-soft px-4 py-4">
        <h2 ref={titulo} tabIndex={-1} className="text-[22px] font-extrabold text-success outline-none">{vuelto > 0 ? `Vuelto ${formatMoney(vuelto)}` : 'Cobrado'}</h2>
        <p className="mt-1 text-[13.5px] font-semibold text-text-2">Venta N.º {venta.numero}: {formatMoney(venta.total)} · {metodoLabel(venta.metodo)}</p>
      </div>
      {error?.tipo === 'mensaje' && <p role="alert" className={alerta}>{error.texto}</p>}
      <div className="flex flex-wrap gap-2 [&>button]:flex-1">
        <button type="button" className={btnGhost} disabled={deshaciendo} onClick={onDeshacer}>{deshaciendo ? 'Deshaciendo…' : 'Deshacer'}</button>
        {onListo && <button type="button" className={btnPrimary} disabled={deshaciendo} onClick={onListo}>Listo</button>}
      </div>
      <p className="text-[12.5px] text-text-3">¿Te equivocaste? Deshacer anula la venta y deja todo en la cuenta para corregirlo.</p>
    </div>
  );
};

/** La cuenta en curso: qué lleva, cómo paga y cobrar. Después de cobrar muestra el vuelto y deja deshacer. */
export const CuentaVenta = ({ cobrando, deshaciendo, error, aviso, onCobrar, onDeshacer, onVaciar, onCorregirStock, onListo }: Props) => {
  const { lineas, metodo, referencia, pagaCon, ultima, cambiarLinea, quitarLinea, cambiarPago } = cuentaVentaStore();
  const [intento, setIntento] = useState(false);

  if (lineas.length === 0) {
    return ultima
      ? <Cobrada ultima={ultima} deshaciendo={deshaciendo} error={error} onDeshacer={onDeshacer} onListo={onListo} />
      : <p className="pb-9 pt-6 text-center text-[13.5px] text-text-3">Tocá lo que lleva o pasá el lector. Acá se arma la cuenta.</p>;
  }

  const total = totalDe(lineas);
  const vuelto = metodo === 'EFECTIVO' && pagaCon !== '' ? pagaCon - total : 0;
  const lineaMal = lineas.some((linea) => !linea.precio || linea.archivado || (linea.stock !== null && linea.cantidad > linea.stock));
  const referenciaMal = metodo !== null && metodo !== 'EFECTIVO' && tieneEmojis(referencia);
  const falta = lineaMal || referenciaMal ? 'Corregí lo marcado para poder cobrar.'
    : !metodo ? 'Elegí cómo te pagó.'
      : vuelto < 0 ? `Con eso no alcanza: faltan ${formatMoney(-vuelto)}.`
        : vuelto >= VUELTO_MAXIMO ? `Fijate con cuánto paga: el vuelto daría ${formatMoney(vuelto)}.`
          : null;
  const conflicto = error?.tipo === 'conflicto' ? error : null;
  const mensaje = intento && falta ? falta : error?.tipo === 'mensaje' ? error.texto : null;

  return (
    <fieldset disabled={cobrando} aria-busy={cobrando} className="m-0 min-w-0 border-0 p-0">
      <p role="status" className={aviso ? 'mb-2 rounded-lg bg-surface-2 px-3 py-2 text-[13px] font-semibold text-text-2' : 'sr-only'}>{aviso}</p>
      <div>
        {lineas.map((linea) => (
          <LineaCuenta
            key={linea.id}
            linea={linea}
            intento={intento}
            onCambiar={(cambio) => cambiarLinea(linea.id, cambio)}
            onQuitar={() => quitarLinea(linea.id)}
            onCorregirStock={() => onCorregirStock(linea)}
          />
        ))}
      </div>
      {!conflicto && (
        <div className="-mt-1 flex justify-end">
          <button type="button" className="min-h-11 touch-manipulation rounded-md text-[13px] font-bold text-text-3 underline transition hover:text-text focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] sm:min-h-8" onClick={onVaciar}>Vaciar la cuenta</button>
        </div>
      )}
      <div className="border-t border-border pt-3">
        <Pago total={total} metodo={metodo} referencia={referencia} pagaCon={pagaCon} onCambiar={cambiarPago} />
      </div>
      {/* El total y Cobrar quedan a la vista aunque la cuenta sea larga. */}
      <div className="sticky bottom-0 z-10 mt-4 space-y-2.5 border-t border-border bg-surface pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
        <p className="flex items-baseline justify-between gap-3">
          <span className="text-[14px] font-bold text-text-2">Total</span>
          <strong className="font-mono text-[24px] font-extrabold tracking-tight">{formatMoney(total)}</strong>
        </p>
        {conflicto ? (
          <div role="alert" className={alerta}>
            <p>Esta cuenta ya se había cobrado{conflicto.numero ? `: es la Venta N.º ${conflicto.numero}` : ''}. Revisala antes de cobrar de nuevo.</p>
            <Link to="/ventas/hechas" className="inline-flex min-h-11 items-center font-bold underline sm:min-h-8">Ver ventas</Link>
          </div>
        ) : mensaje ? <p role="alert" className={alerta}>{mensaje}</p> : null}
        {conflicto ? (
          <button type="button" className={`${btnPrimary} w-full`} onClick={onVaciar}>Empezar otra cuenta</button>
        ) : (
          <button
            type="button"
            className={`${btnPrimary} min-h-12! w-full text-[16px]`}
            onClick={() => {
              setIntento(falta !== null);
              if (falta === null) onCobrar(vuelto);
            }}
          >
            {cobrando ? 'Cobrando…' : `Cobrar ${formatMoney(total)}`}
          </button>
        )}
      </div>
    </fieldset>
  );
};
