import { FormActions, Modal } from '../../../components/Modal';
import { btnDanger, btnGhost } from '../../../components/ui';
import { metodoLabel } from '../../../config/cobros';
import { formatDate, formatDateTime, formatMoney } from '../../../utils/format';
import { categoriaLabel } from '../categorias';
import type { Salida } from '../types';

interface Props {
  salida: Salida;
  /** Por qué no se puede anular aunque siga activa; null si se puede. */
  motivoSinAnular: string | null;
  onClose: () => void;
  onAnular: () => void;
}

const Dato = ({ titulo, children }: { titulo: string; children: string }) => (
  <div className="flex justify-between gap-4">
    <dt className="text-text-3">{titulo}</dt>
    <dd className="min-w-0 text-right font-semibold text-text [overflow-wrap:anywhere]">{children}</dd>
  </div>
);

export const SalidaDetalleModal = ({ salida, motivoSinAnular, onClose, onAnular }: Props) => {
  const anulada = salida.estado === 'ANULADA';
  return (
    <Modal
      isOpen
      onClose={onClose}
      title={categoriaLabel(salida.categoria)}
      size="sm"
      footer={(
        <FormActions>
          <button type="button" className={btnGhost} onClick={onClose}>Cerrar</button>
          {!anulada && motivoSinAnular === null && <button type="button" className={btnDanger} onClick={onAnular}>Anular salida</button>}
        </FormActions>
      )}
    >
      <div className="space-y-4">
        {anulada && (
          <div className="rounded-lg bg-danger-soft px-3 py-2.5 text-[13px] text-danger-fg">
            <p className="font-bold">La anuló {salida.anuladaPor ?? 'alguien del taller'} el {formatDateTime(salida.anuladaAt)}</p>
            <p className="[overflow-wrap:anywhere]">Motivo: {salida.motivoAnulacion}</p>
          </div>
        )}
        <p className={`font-mono text-[26px] font-extrabold ${anulada ? 'text-text-3 line-through' : ''}`}>{formatMoney(salida.monto)}</p>
        <dl className="space-y-1.5 text-[13px]">
          <Dato titulo="Fecha">{formatDate(salida.fecha)}</Dato>
          <Dato titulo="Pago">{metodoLabel(salida.metodo)}</Dato>
          {salida.detalle && <Dato titulo="Detalle">{salida.detalle}</Dato>}
          <Dato titulo="Registró">{`${salida.registradaPor}, ${formatDateTime(salida.registradaAt)}`}</Dato>
        </dl>
        {!anulada && motivoSinAnular && <p className="rounded-lg bg-surface-2 px-3 py-2 text-[12.5px] text-text-2">{motivoSinAnular}</p>}
      </div>
    </Modal>
  );
};
