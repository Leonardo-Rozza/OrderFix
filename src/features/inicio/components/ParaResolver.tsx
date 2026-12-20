import { Link } from 'react-router';
import { card } from '../../../components/ui';
import type { DashboardTaller } from '../../../types';

const LISTOS_HREF = '/reparaciones?vista=board&etapa=LISTO';

interface Props {
  taller: DashboardTaller;
  /** Articles under their minimum; 0 when the workshop has no inventory. */
  stockBajo: number;
}

interface Pendiente { key: string; cantidad: number; texto: string; detalle: string; to: string; urgente?: boolean }

const s = (n: number, singular: string, plural: string) => (n === 1 ? singular : plural);

/** What needs someone today. Only what is really pending: a zero is not a task. */
export const ParaResolver = ({ taller, stockBajo }: Props) => {
  const avisos = taller.avisosPendientes ?? 0;
  const pendientes: Pendiente[] = [
    {
      key: 'atrasadas', cantidad: taller.atrasadas, urgente: true, to: '/reparaciones?vista=list',
      texto: s(taller.atrasadas, 'reparación atrasada', 'reparaciones atrasadas'), detalle: 'Pasó la fecha de entrega',
    },
    {
      key: 'avisos', cantidad: avisos, to: '/reparaciones/por-avisar',
      texto: s(avisos, 'cliente por avisar', 'clientes por avisar'), detalle: 'Esperan noticias tuyas',
    },
    {
      key: 'demorados', cantidad: taller.listosDemorados, to: LISTOS_HREF,
      texto: s(taller.listosDemorados, 'equipo sin retirar', 'equipos sin retirar'),
      detalle: `Listo${s(taller.listosDemorados, '', 's')} hace más de ${taller.diasDemora} días`,
    },
    {
      key: 'presupuestos', cantidad: taller.presupuestosEsperando, to: '/reparaciones?vista=board&etapa=APROBACION',
      texto: s(taller.presupuestosEsperando, 'presupuesto sin respuesta', 'presupuestos sin respuesta'), detalle: 'Espera el cliente',
    },
    {
      key: 'stock', cantidad: stockBajo, to: '/inventario',
      texto: s(stockBajo, 'artículo con stock bajo', 'artículos con stock bajo'), detalle: 'Conviene reponer',
    },
  ].filter((p) => p.cantidad > 0);

  return (
    <section aria-labelledby="inicio-para-resolver" className={`${card} min-w-0 overflow-hidden`}>
      <h2 id="inicio-para-resolver" className="m-0 px-[18px] pb-2 pt-4 text-[18px] font-bold">Para resolver</h2>
      {pendientes.length === 0 ? (
        <p className="m-0 px-[18px] pb-5 text-[14px] text-text-2">No hay nada pendiente.</p>
      ) : (
        <ul className="m-0 list-none p-0">
          {pendientes.map((p) => (
            <li key={p.key} className="border-t border-border">
              <Link
                to={p.to}
                className="grid min-h-[60px] grid-cols-[52px_minmax(0,1fr)_auto] items-center gap-x-2 px-[18px] py-2 text-text transition hover:bg-surface-2 hover:text-text focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-[var(--ring)]"
              >
                <span className={`font-display text-[32px] leading-none ${p.urgente ? 'text-danger-fg' : ''}`}>{p.cantidad}</span>{' '}
                <span className="min-w-0">
                  <span className="block text-[15px] font-semibold leading-snug">{p.texto}</span>{' '}
                  <span className="block text-[13px] text-text-2">{p.detalle}</span>
                </span>
                <svg aria-hidden="true" viewBox="0 0 20 20" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={1.8} className="text-text-3">
                  <path d="m8 5 5 5-5 5" />
                </svg>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
