import { btnGhost, card } from '../../../components/ui';
import { formatDateTime, formatMoney } from '../../../utils/format';
import type { CajaActual } from '../types';
import { Cuenta } from './Cuenta';

interface Props {
  caja: CajaActual;
  isAdmin: boolean;
  /** Sin PRO, o para un empleado, no se puede volver a empezar. */
  onReiniciar?: () => void;
}

/** Lo que tendría que haber ahora. Un empleado ve cuándo se contó por última vez y nada más: cuenta sin saber el resultado. */
export const EfectivoEnCaja = ({ caja, isAdmin, onReiniciar }: Props) => (
  <section aria-label="Efectivo en la caja" className={`${card} p-5`}>
    {isAdmin && caja.esperado !== null ? (
      <>
        <div className="text-[13px] font-bold text-text-2">En la caja tendría que haber</div>
        <div className="mb-3 mt-1 font-mono text-[30px] font-extrabold tracking-tight [overflow-wrap:anywhere]">{formatMoney(caja.esperado)}</div>
        {caja.esperado < 0 && (
          <p role="note" className="mb-3 rounded-lg bg-warning-soft px-3 py-2.5 text-[13px] font-semibold text-warning">
            Salió más efectivo del que entró. Quizás falta registrar un cobro, o algo de lo que se restó no salió de la caja.
          </p>
        )}
        {/* El total ya está arriba, en grande. */}
        <Cuenta {...caja} conTotal={false} />
        {!!caja.salidasAnteriores && (
          <p className="mt-3 text-[12.5px] text-text-2">
            Hay {formatMoney(caja.salidasAnteriores)} en salidas cargadas ahora con fecha anterior al último conteo. No se restan: ese efectivo ya no estaba cuando se contó.
          </p>
        )}
      </>
    ) : (
      <>
        <div className="text-[13px] font-bold text-text-2">Quedó en la caja</div>
        <div className="mt-1 font-mono text-[30px] font-extrabold tracking-tight [overflow-wrap:anywhere]">{formatMoney(caja.inicial)}</div>
        <p className="mt-3 text-[13px] text-text-2">Al terminar, contá el efectivo y anotá cuánto hay. El resultado lo ve un administrador.</p>
      </>
    )}
    <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-border pt-3 text-[12.5px] text-text-3">
      <p className="min-w-0">Último conteo: {caja.contadoPor}, {formatDateTime(caja.desde)}.{isAdmin && ' Es lo que da lo registrado en OrdenFix.'}</p>
      {onReiniciar && <button type="button" className={`${btnGhost} -ml-2 py-1.5 sm:ml-0`} onClick={onReiniciar}>Empezar de nuevo</button>}
    </div>
  </section>
);
