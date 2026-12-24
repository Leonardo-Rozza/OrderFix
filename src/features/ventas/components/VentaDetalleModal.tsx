import { FormActions, Modal } from '../../../components/Modal';
import { btnDanger, btnGhost } from '../../../components/ui';
import { metodoLabel } from '../../../config/cobros';
import { formatDateTime, formatMoney } from '../../../utils/format';
import type { Venta } from '../types';

interface Props {
  venta: Venta;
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

export const VentaDetalleModal = ({ venta, motivoSinAnular, onClose, onAnular }: Props) => {
  const anulada = venta.estado === 'ANULADA';
  const tocaStock = venta.items.some(({ articuloId }) => articuloId !== null);
  return (
    <Modal
      isOpen
      onClose={onClose}
      title={`Venta N.º ${venta.numero}`}
      size="sm"
      footer={(
        <FormActions>
          <button type="button" className={btnGhost} onClick={onClose}>Cerrar</button>
          {!anulada && motivoSinAnular === null && <button type="button" className={btnDanger} onClick={onAnular}>Anular venta</button>}
        </FormActions>
      )}
    >
      <div className="space-y-4">
        {anulada && (
          <div className="rounded-lg bg-danger-soft px-3 py-2.5 text-[13px] text-danger-fg">
            <p className="font-bold">La anuló {venta.anuladaPor ?? 'alguien del taller'} el {formatDateTime(venta.anuladaAt)}</p>
            <p className="[overflow-wrap:anywhere]">Motivo: {venta.motivoAnulacion}</p>
            {tocaStock && <p>{venta.stockDevuelto ? 'Los artículos volvieron al stock.' : 'Los artículos no volvieron al stock.'}</p>}
          </div>
        )}
        <ul className="divide-y divide-border border-y border-border">
          {venta.items.map((item, i) => (
            <li key={i} className="flex items-start justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <div className="text-[14px] font-bold [overflow-wrap:anywhere]">{item.nombre}</div>
                <div className="text-[12.5px] text-text-3">
                  {item.cantidad} × {formatMoney(item.precio)}{item.articuloId === null ? ' · artículo suelto' : ''}
                </div>
              </div>
              <span className="shrink-0 font-mono text-[14px] font-bold">{formatMoney(item.subtotal)}</span>
            </li>
          ))}
        </ul>
        <p className="flex items-baseline justify-between gap-3">
          <span className="text-[14px] font-bold text-text-2">Total</span>
          <strong className={`font-mono text-[22px] font-extrabold ${anulada ? 'text-text-3 line-through' : ''}`}>{formatMoney(venta.total)}</strong>
        </p>
        <dl className="space-y-1.5 text-[13px]">
          <Dato titulo="Fecha">{formatDateTime(venta.fecha)}</Dato>
          <Dato titulo="Pago">{metodoLabel(venta.metodo)}</Dato>
          {venta.referencia && <Dato titulo="Referencia">{venta.referencia}</Dato>}
          {venta.vendedor && <Dato titulo="Vendió">{venta.vendedor}</Dato>}
        </dl>
        {!anulada && motivoSinAnular && <p className="rounded-lg bg-surface-2 px-3 py-2 text-[12.5px] text-text-2">{motivoSinAnular}</p>}
      </div>
    </Modal>
  );
};
