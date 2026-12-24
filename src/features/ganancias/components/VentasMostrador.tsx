import { card } from '../../../components/ui';
import { formatMoney } from '../../../utils/format';
import type { VentasDelPeriodo } from '../types';

const etiqueta = 'text-[12px] font-extrabold uppercase tracking-wide text-text-3';
const cifra = 'mt-1 font-mono text-[22px] font-extrabold [overflow-wrap:anywhere]';

/** Lo que dejaron las ventas de mostrador. Va aparte: no se mezcla con la ganancia de las reparaciones. */
export const VentasMostrador = ({ ventas: { cantidad, total, ganancia, sinCosto } }: { ventas: VentasDelPeriodo }) => {
  const perdida = ganancia !== null && ganancia < 0;
  const conCosto = cantidad - sinCosto;
  const alcance = ganancia !== null && sinCosto > 0 ? ` de ${conCosto} ${conCosto === 1 ? 'venta' : 'ventas'}` : '';
  return (
    <section aria-label="Ventas de mostrador" className={`${card} p-5`}>
      <h3 className="text-[15px] font-extrabold text-text">Ventas de mostrador</h3>
      <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-3">
        <div><dt className={etiqueta}>Ventas</dt><dd className={cifra}>{cantidad}</dd></div>
        <div><dt className={etiqueta}>Total vendido</dt><dd className={cifra}>{formatMoney(total)}</dd></div>
        <div>
          <dt className={etiqueta}>{perdida ? 'Pérdida' : 'Ganancia'}{alcance}</dt>
          {ganancia === null
            ? <dd className="mt-1 text-[13.5px] font-semibold text-text-2">Falta el costo de lo que vendiste.</dd>
            : <dd className={`${cifra} ${perdida ? 'text-danger-fg' : 'text-primary'}`}>{formatMoney(Math.abs(ganancia))}</dd>}
        </div>
      </dl>
      {sinCosto > 0 && (
        <p className="mt-4 border-t border-border pt-3 text-[13px] font-semibold text-text-2">
          {sinCosto === 1 ? 'Una venta tiene' : `${sinCosto} ventas tienen`} algo sin costo: un artículo suelto o uno que no lo tenía cargado al venderlo. El costo cargado en Inventario cuenta desde la próxima venta.
        </p>
      )}
    </section>
  );
};
