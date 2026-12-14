import { useNavigate } from 'react-router';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { EstadoBadge } from '../components/EstadoBadge';
import { DashboardRepairSummary } from '../components/DashboardRepairSummary';
import { ErrorState } from '../components/ErrorState';
import { ESTADOS_CERRADOS } from '../config/estados';
import { formatMoney } from '../utils/format';
import { equipoLabel, clienteLabel, ordenLabel } from '../features/reparaciones';
import { PagoChip } from '../components/PagoChip';
import { ExportExcelButton } from '../components/ExportExcelButton';
import { useDashboardQuery } from '../api/queries/dashboard.queries';
import { useClientesQuery } from '../features/clientes';
import { DASHBOARD_CLIENTES_PARAMS } from '../config/lists';
import { useFunciones } from '../api/queries/suscripcion.queries';
import { useSessionIdentity } from '../hooks/useSessionIdentity';
import { Link } from 'react-router';
import { dashboardDateLabel, firstName, greetingFor } from '../utils/greeting';

interface KpiProps {
  label: string;
  value: string;
  hint: string;
}

const Kpi = ({ label, value, hint }: KpiProps) => (
  <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm lg:p-5">
    <div className="flex items-center justify-between">
      <div className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-text-2">{label}</div>
    </div>
    <div className="mt-1.5 font-display text-[44px] leading-none lg:text-[52px]">{value}</div>
    <div className="mt-1.5 text-[13px] text-text-2">{hint}</div>
  </div>
);

const KpiSkeleton = () => (
  <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm lg:p-5" aria-hidden="true">
    <div className="ofx-skel h-3.5 w-28 rounded" />
    <div className="ofx-skel mt-2 h-11 w-20 rounded" />
    <div className="ofx-skel mt-2 h-3.5 w-24 rounded" />
  </div>
);

const ROW_COLUMNS = 'sm:grid-cols-[124px_minmax(0,1.5fr)_minmax(0,1fr)_minmax(150px,auto)_104px]';

export const DashboardPage = () => {
  const navigate = useNavigate();
  const identity = useSessionIdentity();
  const { data: stats, isLoading, isError, refetch } = useDashboardQuery('inline');
  const {
    data: clientesPage,
    isLoading: clientesLoading,
    isError: clientesError,
    refetch: refetchClientes,
  } = useClientesQuery(DASHBOARD_CLIENTES_PARAMS);
  const { inventario } = useFunciones();
  const clientesTotal = clientesPage?.page?.totalElements;
  const dashboardReady = !isLoading && !isError && stats !== undefined
    && stats.reparacionesPorEstado != null && stats.totalReparaciones !== undefined;
  const clientesReady = !clientesLoading
    && !clientesError
    && clientesTotal !== undefined;
  const kpisLoading = !isError && !clientesError && (isLoading || clientesLoading);
  const kpisError = isError || clientesError || (!kpisLoading && (!dashboardReady || !clientesReady));
  const kpis = dashboardReady && clientesReady && clientesTotal !== undefined
    ? (() => {
        const counts = stats.reparacionesPorEstado;
        const total = stats.totalReparaciones;
        // Activas = equipos todavía en el taller (excluye entregadas, abandonadas y canceladas).
        const cerradas = ESTADOS_CERRADOS.reduce((sum, estado) => sum + (counts[estado] ?? 0), 0);
        return {
          activas: total - cerradas,
          equiposListos: stats.equiposListos,
          reparacionesEsteMes: stats.reparacionesEsteMes,
          clientesTotal,
        };
      })()
    : null;
  const stockBajo = dashboardReady ? stats.articulosStockBajo : undefined;
  const counts = dashboardReady ? stats.reparacionesPorEstado : undefined;
  const total = dashboardReady ? stats.totalReparaciones : undefined;
  const recientes = dashboardReady ? (stats.ultimasReparaciones ?? []) : [];

  const retryDashboard = () => void refetch();
  const retryKpis = () => {
    void Promise.all([refetch(), refetchClientes()]);
  };

  const today = new Date();
  const listos = dashboardReady ? stats.equiposListos : 0;
  const showStock = inventario && stockBajo !== undefined && stockBajo > 0;
  const showListos = listos > 0;

  return (
    <DashboardLayout title="Inicio">
      <div className="ofx-in mx-auto max-w-[1360px] space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
          {identity.isLoading ? (
            <div role="status" aria-label="Cargando identidad del taller" className="min-w-0 space-y-2">
              <div className="ofx-skel h-4 w-32 max-w-full rounded" />
              <div className="ofx-skel h-9 w-64 max-w-full rounded" />
              <div className="ofx-skel h-4 w-64 max-w-full rounded" />
            </div>
          ) : (
            <div className="min-w-0 max-w-full">
              <p data-testid="dashboard-date" className="m-0 font-mono text-[12px] font-medium uppercase tracking-[0.14em] text-text-2">
                {dashboardDateLabel(today)}
              </p>
              <h1 className="mt-1 max-w-full font-display text-[34px] uppercase leading-[0.98] sm:text-[44px] lg:text-[52px]">
                {greetingFor(today)},{' '}
                <span className="[overflow-wrap:anywhere]" title={identity.nombreSaludo}>
                  {firstName(identity.nombreSaludo)}.
                </span>
              </h1>
              <p className="mt-1.5 max-w-full text-[15px] text-text-2">
                Esto es lo que pasa hoy en{' '}
                <span className="[overflow-wrap:anywhere]" title={identity.taller}>{identity.taller}</span>.
              </p>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2.5">
            <ExportExcelButton />
          </div>
        </div>

        <section
          aria-label="Indicadores del taller"
          aria-busy={kpisLoading}
          className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4"
        >
          {kpisLoading ? (
            Array.from({ length: 4 }).map((_, index) => <KpiSkeleton key={index} />)
          ) : kpisError || !kpis ? (
            <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm sm:col-span-2 xl:col-span-4">
              <ErrorState onRetry={retryKpis} message="No pudimos cargar los indicadores del taller." />
            </div>
          ) : (
            <>
              <Kpi label="Reparaciones activas" value={String(kpis.activas)} hint="En taller ahora" />
              <Kpi label="Equipos sin retirar" value={String(kpis.equiposListos)} hint="Listos para entregar" />
              <Kpi label="Reparaciones del mes" value={String(kpis.reparacionesEsteMes)} hint="Ingresadas este mes" />
              <Kpi label="Clientes" value={String(kpis.clientesTotal)} hint="Cartera total" />
            </>
          )}
        </section>

        <DashboardRepairSummary
          counts={counts}
          total={total}
          isLoading={isLoading}
          isError={isError}
          onRetry={retryDashboard}
        />

        <div className={`grid grid-cols-1 items-start gap-3.5 ${showStock || showListos ? 'lg:grid-cols-[minmax(0,3fr)_minmax(260px,1fr)]' : ''}`}>
          {/* Ingresos recientes */}
          <div className="min-w-0 overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
            <div className="flex items-center justify-between border-b border-border px-[18px] py-4">
              <div className="text-[18px] font-bold">Ingresos recientes</div>
              <button type="button" onClick={() => navigate('/reparaciones')} className="text-[13px] font-bold text-primary hover:underline">
                Ver reparaciones →
              </button>
            </div>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 border-b border-border px-[18px] py-3 last:border-0">
                  <div className="ofx-skel h-9 w-9 rounded-[10px]" />
                  <div className="ofx-skel h-4 flex-1 rounded" />
                </div>
              ))
            ) : isError ? (
              <ErrorState onRetry={retryDashboard} message="No pudimos cargar los ingresos recientes." />
            ) : !dashboardReady ? (
              <ErrorState onRetry={retryDashboard} message="No pudimos cargar los ingresos recientes." />
            ) : recientes.length === 0 ? (
              <div className="px-[18px] py-7 text-center">
                <p className="text-[15px] font-extrabold">Todavía no hay reparaciones</p>
                <p className="mt-1 text-[13px] text-text-3">Cargá la primera para verla acá.</p>
              </div>
            ) : (
              <>
                <div
                  aria-hidden="true"
                  className={`hidden gap-3 border-b border-border px-[18px] py-2.5 font-mono text-[11px] uppercase tracking-[0.1em] text-text-2 sm:grid ${ROW_COLUMNS}`}
                >
                  <span>Orden</span>
                  <span>Equipo</span>
                  <span>Cliente</span>
                  <span>Estado</span>
                  <span className="text-right">Total</span>
                </div>
                {recientes.map((r) => (
                  <div
                    key={r.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`Abrir reparación ${ordenLabel(r)} — ${equipoLabel(r)}`}
                    onClick={() => navigate(`/reparaciones/${r.id}`)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        navigate(`/reparaciones/${r.id}`);
                      }
                    }}
                    className={`grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 border-b border-border px-[18px] py-3 transition last:border-0 hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-[var(--ring)] sm:items-center ${ROW_COLUMNS}`}
                  >
                    <span className="col-start-1 row-start-1 min-w-0 font-mono text-[13px] font-semibold text-primary [overflow-wrap:anywhere] sm:col-auto sm:row-auto sm:whitespace-nowrap">
                      {ordenLabel(r)}
                    </span>
                    <div className="col-span-2 min-w-0 sm:col-span-1">
                      <div className="text-[14px] font-semibold [overflow-wrap:anywhere] sm:truncate sm:[overflow-wrap:normal]">{equipoLabel(r)}</div>
                      <div className="truncate text-[12.5px] text-text-2">{r.descripcionProblema}</div>
                    </div>
                    <div className="col-span-2 min-w-0 text-[13px] text-text-2 [overflow-wrap:anywhere] sm:col-span-1 sm:truncate sm:text-[14px] sm:text-text sm:[overflow-wrap:normal]">{clienteLabel(r)}</div>
                    <div className="col-span-2 flex min-w-0 flex-wrap items-center gap-1.5 sm:col-span-1 sm:flex-col sm:items-start sm:gap-1">
                      <EstadoBadge estado={r.estado} />
                      <PagoChip
                        estadoPago={r.estadoPago}
                        saldo={r.saldo}
                        excedente={r.excedente}
                        requiereRevision={r.requiereRevision}
                      />
                    </div>
                    <div className="col-start-2 row-start-1 min-w-0 justify-self-end text-right font-mono text-[13.5px] font-semibold [overflow-wrap:anywhere] sm:col-auto sm:row-auto sm:whitespace-nowrap">{formatMoney(r.total ?? r.precioFinal ?? r.precioEstimado)}</div>
                  </div>
                ))}
              </>
            )}
          </div>

          {(showStock || showListos) && (
            <section aria-labelledby="para-revisar-title" className="flex min-w-0 flex-col gap-3.5 rounded-2xl border border-border bg-surface p-4 shadow-sm">
              <h2 id="para-revisar-title" className="m-0 text-[18px] font-bold">Para revisar</h2>
              {showStock && (
                <div className="flex gap-3 rounded-xl bg-warning-soft p-3.5">
                  <span className="font-mono text-[22px] font-semibold leading-none text-warning">{stockBajo}</span>
                  <span className="min-w-0 text-[14px] leading-[1.45]">
                    <span className="block">{stockBajo} artículo{stockBajo === 1 ? '' : 's'} con stock bajo</span>
                    <Link to="/inventario" className="font-bold text-warning hover:text-warning hover:underline">Ver inventario →</Link>
                  </span>
                </div>
              )}
              {showListos && (
                <div className="flex gap-3 rounded-xl bg-surface-2 p-3.5">
                  <span className="font-mono text-[22px] font-semibold leading-none">{listos}</span>
                  <span className="min-w-0 text-[14px] leading-[1.45]">
                    <span className="block">{listos} equipo{listos === 1 ? ' listo' : 's listos'} para retirar</span>
                    <Link to="/reparaciones?vista=board&etapa=LISTO" className="font-bold">Ver listos →</Link>
                  </span>
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};
