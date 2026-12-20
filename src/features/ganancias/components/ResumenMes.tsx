import { card } from '../../../components/ui';
import { formatMoney } from '../../../utils/format';
import { mensajeFaltaCosto } from '../mensajes';
import type { GananciasMes } from '../types';

// En una fila de cuatro el importe se achica un poco para que entre entero.
const cifra = 'mt-1 font-mono text-[22px] font-extrabold xl:text-[18px] 2xl:text-[22px]';
// Los importes quedan a la misma altura aunque una etiqueta ocupe dos renglones.
const celda = 'flex min-w-0 flex-col justify-between';
const etiqueta = 'text-[12px] font-extrabold uppercase tracking-wide text-text-3';

/** Cifras del mes. La ganancia cuenta solo las reparaciones con todos sus costos. */
export const ResumenMes = ({ datos }: { datos: GananciasMes }) => {
  const { ganancia } = datos;
  const perdida = ganancia !== null && ganancia < 0;
  // Con costos sin cargar la cuenta no cierra contra el total: la etiqueta dice cuántas reparaciones entran.
  const completas = datos.reparaciones - datos.sinCosto.length;
  const alcance = ganancia !== null && datos.sinCosto.length > 0
    ? ` de ${completas} ${completas === 1 ? 'reparación' : 'reparaciones'}`
    : '';

  return (
    <section aria-label={datos.mes === null ? 'Resumen del período' : 'Resumen del mes'} className={`${card} p-5`}>
      <dl className={`grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 ${ganancia === null ? 'xl:grid-cols-3' : 'xl:grid-cols-4'}`}>
        <div className={celda}>
          <dt className={etiqueta}>Trabajos entregados</dt>
          <dd className={cifra}>{datos.reparaciones}</dd>
        </div>
        <div className={celda}>
          <dt className={etiqueta}>Total trabajado</dt>
          <dd className={cifra}>{formatMoney(datos.total)}</dd>
        </div>
        {ganancia !== null && (
          <div className={celda}>
            <dt className={etiqueta}>{`Costo de repuestos${alcance}`}</dt>
            <dd className={cifra}>{formatMoney(datos.costoRepuestos)}</dd>
          </div>
        )}
        <div className={`${celda} ${perdida ? 'text-danger-fg' : ''}`}>
          <dt className={perdida ? 'text-[12px] font-extrabold uppercase tracking-wide' : etiqueta}>
            {`${perdida ? 'Pérdida' : 'Ganancia'}${alcance}`}
          </dt>
          {ganancia === null ? (
            <dd className="mt-1 text-[13.5px] font-semibold text-text-2">
              Cargá los costos de los repuestos para ver la ganancia.
            </dd>
          ) : (
            <dd className={`${cifra} ${perdida ? '' : 'text-primary'}`}>
              {formatMoney(Math.abs(ganancia))}
            </dd>
          )}
        </div>
      </dl>
      {datos.sinCosto.length > 0 && (
        <p className="mt-4 border-t border-border pt-3 text-[13px] font-semibold text-text-2">
          {mensajeFaltaCosto(datos.sinCosto.length, datos.reparaciones)}
        </p>
      )}
    </section>
  );
};
