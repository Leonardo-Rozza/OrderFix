import { Link } from 'react-router';
import { formatMoney } from '../../../utils/format';
import type { CajaResumen } from '../../../types';

const ENLACE = 'inline-flex min-h-11 items-center text-[13px] font-bold text-primary hover:underline sm:min-h-0';

/**
 * Lo que entró, lo que salió y la diferencia del período. Solo para el titular: el backend no le manda las salidas
 * a un empleado. Sin ninguna salida registrada no hay diferencia que mostrar, porque sería repetir lo cobrado.
 */
export const EntroSalio = ({ caja, conCierre = false }: { caja: CajaResumen; conCierre?: boolean }) => {
  const { salidas } = caja;
  if (!salidas) return null;
  const enlaces = (
    <div className="flex flex-wrap gap-x-4">
      <Link to={`/salidas?desde=${caja.desde}&hasta=${caja.hasta}`} className={ENLACE}>Ver salidas</Link>
      {conCierre && <Link to="/salidas/cierre" className={ENLACE}>Cierre de caja</Link>}
    </div>
  );
  if (salidas.cantidad === 0) {
    return (
      <section aria-label="Entró y salió" className="flex flex-wrap items-center justify-between gap-x-4 rounded-2xl border border-border bg-surface px-5 py-3 text-[13px] text-text-2 shadow-sm">
        <p className="min-w-0">No hay salidas registradas en este período. Si cargás los gastos, acá ves la diferencia.</p>
        {enlaces}
      </section>
    );
  }
  const cifras = [
    { titulo: 'Entró', valor: caja.totalCobrado, tono: 'text-success' },
    { titulo: 'Salió', valor: salidas.total, tono: 'text-text' },
    // Se resta en centavos: con decimales, 0,3 − 0,1 no da 0,2.
    { titulo: 'Diferencia', valor: (Math.round(caja.totalCobrado * 100) - Math.round(salidas.total * 100)) / 100, tono: 'text-text' },
  ];
  return (
    <section aria-label="Entró y salió" className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
      <dl className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-3">
        {cifras.map(({ titulo, valor, tono }) => (
          <div key={titulo} className="flex min-w-0 items-baseline justify-between gap-3 sm:block">
            <dt className="text-[13px] font-bold text-text-2">{titulo}</dt>
            <dd className={`min-w-0 font-mono text-[18px] font-extrabold tracking-tight [overflow-wrap:anywhere] sm:mt-1 sm:text-[22px] ${valor < 0 ? 'text-danger-fg' : tono}`}>{formatMoney(valor)}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 border-t border-border pt-3 text-[12.5px] text-text-3">
        <p className="min-w-0">Es lo registrado en OrdenFix, no el saldo de tu caja ni de una cuenta.</p>
        {enlaces}
      </div>
    </section>
  );
};
