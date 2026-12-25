import { btnGhost, card } from '../../../components/ui';
import { formatDateTime, formatMoney } from '../../../utils/format';
import type { CajaActual } from '../types';
import { Cuenta } from './Cuenta';

interface Props {
  caja: CajaActual;
  /** Sin PRO, o para un empleado, no se puede volver a empezar. */
  onReiniciar?: () => void;
}

/** Lo que tendría que haber ahora, de dónde sale y qué viene faltando o sobrando de antes. */
export const EfectivoEnCaja = ({ caja, onReiniciar }: Props) => {
  const esperado = caja.esperado ?? 0;
  const acumulada = caja.diferenciaAcumulada ?? 0;
  return (
    <section aria-label="Efectivo en la caja" className={`${card} p-5`}>
      <div className="text-[13px] font-bold text-text-2">En la caja tendría que haber</div>
      <div className="mb-3 mt-1 font-mono text-[30px] font-extrabold tracking-tight [overflow-wrap:anywhere]">{formatMoney(esperado)}</div>
      {esperado < 0 && (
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
      {acumulada !== 0 && (
        <p role="note" className="mt-3 rounded-lg bg-surface-2 px-3 py-2.5 text-[13px] text-text-2">
          <strong className="text-text">De los cierres anteriores {acumulada < 0 ? 'faltan' : 'sobran'} {formatMoney(Math.abs(acumulada))}.</strong>
          {acumulada < 0 && ' Si aparece ese efectivo, ponelo en la caja y cerrala de nuevo contando qué pasó: queda compensado.'}
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-border pt-3 text-[12.5px] text-text-3">
        <p className="min-w-0">Último conteo: {caja.contadoPor}, {formatDateTime(caja.desde)}. Es lo que da lo registrado en OrdenFix.</p>
        {onReiniciar && <button type="button" className={`${btnGhost} -ml-2 py-1.5 sm:ml-0`} onClick={onReiniciar}>Empezar de nuevo</button>}
      </div>
    </section>
  );
};
