import { FormActions, Modal } from '../../../components/Modal';
import { btnDanger, btnGhost } from '../../../components/ui';
import { formatDateTime, formatMoney } from '../../../utils/format';
import { restar, resultado } from '../cuenta';
import type { Arqueo } from '../types';
import { Cuenta } from './Cuenta';

interface Props {
  arqueo: Arqueo;
  /** Por qué no se puede anular aunque siga activo; null si se puede. */
  motivoSinAnular: string | null;
  onClose: () => void;
  onAnular: () => void;
}

const Dato = ({ titulo, children }: { titulo: string; children: string }) => (
  <div className="flex justify-between gap-4">
    <dt className="shrink-0 text-text-3">{titulo}</dt>
    <dd className="min-w-0 text-right font-semibold text-text [overflow-wrap:anywhere]">{children}</dd>
  </div>
);

export const ArqueoDetalleModal = ({ arqueo, motivoSinAnular, onClose, onAnular }: Props) => {
  const anulado = arqueo.estado === 'ANULADO';
  const retirado = restar(arqueo.contado, arqueo.dejado);
  const { texto, tono } = resultado(arqueo.diferencia ?? 0);
  return (
    <Modal
      isOpen
      onClose={onClose}
      title={arqueo.tipo === 'INICIO' ? 'Inicio de caja' : 'Cierre de caja'}
      size="sm"
      footer={(
        <FormActions>
          <button type="button" className={btnGhost} onClick={onClose}>Cerrar</button>
          {!anulado && motivoSinAnular === null && <button type="button" className={btnDanger} onClick={onAnular}>Anular</button>}
        </FormActions>
      )}
    >
      <div className="space-y-4">
        {anulado && (
          <div className="rounded-lg bg-danger-soft px-3 py-2.5 text-[13px] text-danger-fg">
            <p className="font-bold">Lo anuló {arqueo.anuladoPor ?? 'alguien del taller'} el {formatDateTime(arqueo.anuladoAt)}</p>
            <p className="[overflow-wrap:anywhere]">Motivo: {arqueo.motivoAnulacion}</p>
          </div>
        )}
        <div>
          <p className="text-[13px] font-bold text-text-2">Contado</p>
          <p className={`font-mono text-[26px] font-extrabold [overflow-wrap:anywhere] ${anulado ? 'text-text-3 line-through' : ''}`}>{formatMoney(arqueo.contado)}</p>
          {arqueo.diferencia !== null && <p className={`text-[14px] font-extrabold ${anulado ? 'text-text-3' : tono}`}>{texto}</p>}
        </div>
        <Cuenta {...arqueo} />
        <dl className="space-y-1.5 border-t border-border pt-3 text-[13px]">
          {arqueo.tipo === 'CIERRE' && <Dato titulo="Quedó en la caja">{formatMoney(arqueo.dejado)}</Dato>}
          {retirado > 0 && <Dato titulo="Se retiró">{formatMoney(retirado)}</Dato>}
          {arqueo.desde && <Dato titulo="Desde">{formatDateTime(arqueo.desde)}</Dato>}
          <Dato titulo={arqueo.desde ? 'Hasta' : 'Fecha'}>{formatDateTime(arqueo.hasta)}</Dato>
          <Dato titulo="Contó">{arqueo.registradoPor}</Dato>
          {arqueo.nota && <Dato titulo="Nota">{arqueo.nota}</Dato>}
        </dl>
        {!anulado && motivoSinAnular && <p className="rounded-lg bg-surface-2 px-3 py-2 text-[12.5px] text-text-2">{motivoSinAnular}</p>}
      </div>
    </Modal>
  );
};
