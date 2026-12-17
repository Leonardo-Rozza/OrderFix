import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { DashboardDinero, DashboardTaller, DashboardTecnico } from '../types';
import { formatMoney } from '../utils/format';

const LISTOS_HREF = '/reparaciones?vista=board&etapa=LISTO';
const PRESUPUESTOS_HREF = '/reparaciones?vista=board&etapa=APROBACION';
const ATRASADAS_HREF = '/reparaciones?vista=list';

const plural = (n: number, singular: string, pluralForm: string) => `${n} ${n === 1 ? singular : pluralForm}`;

const formatDays = (days: number) => days.toLocaleString('es-AR', { maximumFractionDigits: 1 });

interface KpiProps {
  label: string;
  value: ReactNode;
  /** Siempre dice el período: "hoy", "este mes", "últimos 90 días", "ahora". */
  hint: string;
  /** Línea extra bajo el hint; `tone` la resalta. */
  extra?: { text: string; tone?: 'warning' | 'danger' };
  link?: { to: string; text: string };
  valueTone?: 'danger';
}

export const Kpi = ({ label, value, hint, extra, link, valueTone }: KpiProps) => (
  <div data-kpi className="min-w-0 rounded-2xl border border-border bg-surface p-3 shadow-sm sm:p-4 lg:p-5">
    <div className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-text-2">{label}</div>
    <div className={`mt-1.5 font-display text-[30px] leading-none [overflow-wrap:anywhere] sm:text-[40px] lg:text-[46px] ${valueTone === 'danger' ? 'text-danger-fg' : ''}`}>
      {value}
    </div>
    <div className="mt-1.5 text-[13px] text-text-2">{hint}</div>
    {extra && (
      <div className={`mt-1 text-[13px] font-semibold ${extra.tone === 'danger' ? 'text-danger-fg' : extra.tone === 'warning' ? 'text-warning' : 'text-text-2'}`}>
        {extra.text}
      </div>
    )}
    {link && <Link to={link.to} className="mt-1.5 inline-block text-[13px] font-bold">{link.text}</Link>}
  </div>
);

export const KpiSkeleton = () => (
  <div className="rounded-2xl border border-border bg-surface p-3 shadow-sm sm:p-4 lg:p-5" aria-hidden="true">
    <div className="ofx-skel h-3.5 w-28 rounded" />
    <div className="ofx-skel mt-2 h-11 w-20 rounded" />
    <div className="ofx-skel mt-2 h-3.5 w-24 rounded" />
  </div>
);

export const KpiSection = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => (
  <section aria-labelledby={id} className="space-y-2.5">
    <h2 id={id} className="m-0 text-[18px] font-bold">{title}</h2>
    {children}
  </section>
);

const grid = 'grid grid-cols-2 gap-2.5 sm:gap-3.5 xl:grid-cols-4';

/** Solo se monta para quien el backend le envía `dinero` (administradores). */
export const PlataSection = ({ dinero }: { dinero: DashboardDinero }) => (
  <KpiSection id="inicio-plata" title="Plata">
    <div className={grid}>
      <Kpi label="Cobrado hoy" value={formatMoney(dinero.cobradoHoy)} hint="Cobros de hoy" />
      <Kpi label="Cobrado este mes" value={formatMoney(dinero.cobradoMes)} hint="Cobros de este mes" />
      <Kpi
        label="Pendiente de cobro"
        value={formatMoney(dinero.pendienteDeCobro)}
        hint={plural(dinero.ordenesConSaldo, 'orden terminada', 'órdenes terminadas')}
        link={dinero.ordenesConSaldo > 0 ? { to: LISTOS_HREF, text: 'Ver terminadas →' } : undefined}
      />
      <Kpi
        label="Ticket promedio este mes"
        value={dinero.ticketPromedioMes === null ? '—' : formatMoney(dinero.ticketPromedioMes)}
        hint={dinero.ticketPromedioMes === null
          ? 'Sin entregas este mes'
          : `${dinero.entregadasMes} ${dinero.entregadasMes === 1 ? 'entregada' : 'entregadas'} este mes`}
      />
    </div>
  </KpiSection>
);

interface TallerSectionProps {
  taller: DashboardTaller;
  reparacionesEsteMes: number;
  /** Solo en FREE: tope del plan y cuánto se usó este mes. */
  cupo: { usado: number; limite: number } | null;
  clientes: { state: 'ok'; total: number } | { state: 'loading' } | { state: 'error' };
}

export const TallerSection = ({ taller, reparacionesEsteMes, cupo, clientes }: TallerSectionProps) => (
  <KpiSection id="inicio-taller" title="Taller">
    <div className={grid}>
      <Kpi label="Reparaciones activas" value={String(taller.activas)} hint="En el taller ahora" />
      <Kpi
        label="Atrasadas"
        value={String(taller.atrasadas)}
        hint="Pasó la fecha prometida"
        valueTone={taller.atrasadas > 0 ? 'danger' : undefined}
        link={taller.atrasadas > 0 ? { to: ATRASADAS_HREF, text: 'Ver atrasadas →' } : undefined}
      />
      <Kpi
        label="Listos para retirar"
        value={String(taller.listosParaRetirar)}
        hint="Esperan al cliente ahora"
        extra={taller.listosDemorados > 0
          ? { text: `${taller.listosDemorados} hace más de ${taller.diasDemora} días`, tone: 'warning' }
          : undefined}
        link={taller.listosParaRetirar > 0 ? { to: LISTOS_HREF, text: 'Ver listos →' } : undefined}
      />
      <Kpi
        label="Presupuestos esperando respuesta"
        value={String(taller.presupuestosEsperando)}
        hint="Sin respuesta del cliente ahora"
        link={taller.presupuestosEsperando > 0 ? { to: PRESUPUESTOS_HREF, text: 'Ver presupuestos →' } : undefined}
      />
      <Kpi
        label="Tiempo promedio de reparación"
        value={taller.tiempoPromedioDias === null
          ? '—'
          : taller.tiempoPromedioDias < 1
            ? <span className="text-[20px] sm:text-[24px]">Menos de 1 día</span>
            : <>{formatDays(taller.tiempoPromedioDias)}<span className="text-[20px]">{taller.tiempoPromedioDias === 1 ? ' día' : ' días'}</span></>}
        hint={taller.tiempoPromedioDias === null ? 'Sin entregas en los últimos 90 días' : 'Últimos 90 días'}
      />
      <Kpi
        label="Reparaciones este mes"
        value={String(reparacionesEsteMes)}
        hint="Ingresadas este mes"
        extra={cupo ? { text: `${cupo.usado} de ${cupo.limite} del plan este mes` } : undefined}
        link={cupo ? { to: '/planes', text: 'Ver planes →' } : undefined}
      />
      <Kpi
        label="Clientes"
        value={clientes.state === 'ok' ? String(clientes.total) : clientes.state === 'loading' ? '…' : '—'}
        hint={clientes.state === 'error' ? 'No pudimos cargarlos' : 'Cartera total'}
      />
    </div>
  </KpiSection>
);

export const TecnicosSection = ({ tecnicos }: { tecnicos: DashboardTecnico[] }) => (
  <section
    aria-labelledby="inicio-tecnicos"
    className="min-w-0 overflow-hidden rounded-2xl border border-border bg-surface shadow-sm"
  >
    <h2 id="inicio-tecnicos" className="m-0 px-[18px] pt-4 text-[18px] font-bold">Técnicos</h2>
    <table className="mt-2 w-full border-collapse text-left text-[14px]">
      <thead>
        <tr className="border-b border-border font-mono text-[11px] uppercase tracking-[0.1em] text-text-2">
          <th scope="col" className="px-[18px] py-2.5 font-medium">Técnico</th>
          <th scope="col" className="px-3 py-2.5 text-right font-medium">Activas</th>
          <th scope="col" className="px-[18px] py-2.5 text-right font-medium">Terminadas este mes</th>
        </tr>
      </thead>
      <tbody>
        {tecnicos.map((t) => (
          <tr key={t.tecnicoId ?? 'sin-asignar'} className="border-b border-border last:border-0">
            <td className={`px-[18px] py-2.5 font-semibold [overflow-wrap:anywhere] ${t.tecnicoId === null ? 'text-text-2' : ''}`}>{t.nombre}</td>
            <td className="px-3 py-2.5 text-right font-mono font-semibold">{t.activas}</td>
            <td className="px-[18px] py-2.5 text-right font-mono font-semibold">{t.terminadasMes}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </section>
);
