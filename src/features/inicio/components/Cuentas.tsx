import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { card } from '../../../components/ui';
import type { DashboardDinero, DashboardTaller } from '../../../types';
import { formatMoney } from '../../../utils/format';
import { hoyIso } from '../../numeros/periodo';

const dias = (n: number) => n.toLocaleString('es-AR', { maximumFractionDigits: 1 });

interface FilaProps { label: string; value: ReactNode; detalle?: string; link?: { to: string; text: string } }

const Fila = ({ label, value, detalle, link }: FilaProps) => (
  <div data-kpi className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 border-t border-border px-[18px] py-3">
    <dt className="text-[14px] font-semibold">
      <span className="block">{label}</span>
      {detalle && <span className="block text-[13px] font-normal text-text-2">{detalle}</span>}
      {link && <Link to={link.to} className="mt-0.5 inline-block text-[13px] font-bold">{link.text}</Link>}
    </dt>
    <dd className="m-0 text-right font-display text-[24px] leading-none [overflow-wrap:anywhere]">{value}</dd>
  </div>
);

const Panel = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => (
  <section aria-labelledby={id} className={`${card} min-w-0 overflow-hidden`}>
    <h2 id={id} className="m-0 px-[18px] pb-2 pt-4 text-[18px] font-bold">{title}</h2>
    <dl className="m-0">{children}</dl>
  </section>
);

/** Only mounted for whoever the backend sends `dinero` (administrators). */
export const CajaPanel = ({ dinero }: { dinero: DashboardDinero }) => (
  <Panel id="inicio-caja" title="Caja">
    <Fila
      label="Cobrado hoy"
      value={formatMoney(dinero.cobradoHoy)}
      link={{ to: `/numeros/cobros?desde=${hoyIso()}&hasta=${hoyIso()}`, text: 'Ver cobros de hoy' }}
    />
    <Fila label="Cobrado del mes" value={formatMoney(dinero.cobradoMes)} link={{ to: '/numeros/cobros', text: 'Ver cobros del mes' }} />
    <Fila
      label="Pendiente de cobro"
      value={formatMoney(dinero.pendienteDeCobro)}
      detalle={`${dinero.ordenesConSaldo} ${dinero.ordenesConSaldo === 1 ? 'terminada' : 'terminadas'}`}
    />
    <Fila
      label="Ticket promedio"
      value={dinero.ticketPromedioMes === null ? '—' : formatMoney(dinero.ticketPromedioMes)}
      detalle={dinero.ticketPromedioMes === null
        ? 'Sin entregas este mes'
        : `${dinero.entregadasMes} ${dinero.entregadasMes === 1 ? 'entrega' : 'entregas'} este mes`}
      link={{ to: '/numeros/ganancias', text: 'Ver ganancias del mes' }}
    />
  </Panel>
);

interface TallerPanelProps {
  taller: DashboardTaller;
  reparacionesEsteMes: number;
  /** FREE plan only: the monthly limit and how much of it was used. */
  cupo: { usado: number; limite: number } | null;
  clientes: { state: 'ok'; total: number } | { state: 'loading' } | { state: 'error' };
}

export const TallerPanel = ({ taller, reparacionesEsteMes, cupo, clientes }: TallerPanelProps) => {
  const promedio = taller.tiempoPromedioDias;
  return (
    <Panel id="inicio-taller" title="Taller">
      <Fila
        label="Ingresadas"
        value={reparacionesEsteMes}
        detalle={cupo ? `Este mes, ${cupo.usado} de ${cupo.limite} del plan` : 'Este mes'}
        link={cupo ? { to: '/planes', text: 'Ver planes' } : undefined}
      />
      <Fila
        label="Tiempo promedio"
        value={promedio === null ? '—' : promedio < 1 ? 'Menos de 1 día' : `${dias(promedio)} ${promedio === 1 ? 'día' : 'días'}`}
        detalle={promedio === null ? 'Sin entregas en 90 días' : 'Últimos 90 días'}
      />
      <Fila
        label="Clientes"
        value={clientes.state === 'ok' ? clientes.total : clientes.state === 'loading' ? '…' : '—'}
        detalle={clientes.state === 'error' ? 'No pudimos cargarlos' : 'Registrados'}
      />
    </Panel>
  );
};
