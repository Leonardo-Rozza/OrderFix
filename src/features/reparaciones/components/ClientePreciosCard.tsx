import { card } from '../../../components/ui';
import { formatMoney, iniciales } from '../../../utils/format';
import { clienteLabel } from '../reparacion';
import type { Reparacion } from '../types';

export const ClientePreciosCard = ({ reparacion: rep }: { reparacion: Reparacion }) => {
  const clienteTelefono = rep.clienteTelefono ?? null;

  return (
    <div className={`${card} p-5`}>
      <div className="mb-4 flex items-center gap-3">
        <div className="grid h-11 w-11 flex-shrink-0 place-items-center rounded-full bg-primary-soft text-[15px] font-extrabold text-primary-soft-fg">
          {iniciales(rep.clienteNombre, rep.clienteApellido)}
        </div>
        <div className="min-w-0">
          <div className="truncate text-[15px] font-extrabold">{clienteLabel(rep)}</div>
          {clienteTelefono && <div className="font-mono text-[12.5px] text-text-3">{clienteTelefono}</div>}
        </div>
      </div>
      <div className="flex flex-col gap-2.5">
        <div className="flex justify-between text-[13.5px]">
          <span className="text-text-2">Precio estimado</span>
          <span className="font-mono font-bold">{formatMoney(rep.precioEstimado)}</span>
        </div>
        <div className="flex justify-between text-[13.5px]">
          <span className="text-text-2">Precio final</span>
          <span className="font-mono font-bold">{formatMoney(rep.precioFinal)}</span>
        </div>
        {rep.total != null && (
          <div className="flex justify-between border-t border-border pt-2.5 text-[13.5px]">
            <span className="font-semibold text-text-2">Total (con repuestos)</span>
            <span className="font-mono text-[16px] font-extrabold text-primary">{formatMoney(rep.total)}</span>
          </div>
        )}
      </div>
    </div>
  );
};
