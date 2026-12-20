import { DashboardLayout } from '../layouts/DashboardLayout';
import { EstadoBadge } from '../components/EstadoBadge';
import { DashboardRepairSummary } from '../components/DashboardRepairSummary';
import { ErrorState } from '../components/ErrorState';
import { KpiSkeleton, CajaSection, TallerSection, TecnicosSection } from '../components/DashboardKpis';
import { AvisosPendientesStrip, equipoLabel, clienteLabel, ordenLabel, PrecioReparacion } from '../features/reparaciones';
import { PagoChip } from '../components/PagoChip';
import { ExportExcelButton } from '../components/ExportExcelButton';
import { useDashboardQuery } from '../api/queries/dashboard.queries';
import { useClientesQuery } from '../features/clientes';
import { DASHBOARD_CLIENTES_PARAMS } from '../config/lists';
import { useFunciones } from '../api/queries/suscripcion.queries';
import { useSessionIdentity } from '../hooks/useSessionIdentity';
import { Link } from 'react-router';
import { dashboardDateLabel, firstName, greetingFor } from '../utils/greeting';

const ROW_COLUMNS_CON_PLATA = 'sm:grid-cols-[124px_minmax(0,1.5fr)_minmax(0,1fr)_minmax(150px,auto)_104px]';
const ROW_COLUMNS_SIN_PLATA = 'sm:grid-cols-[124px_minmax(0,1.5fr)_minmax(0,1fr)_minmax(150px,auto)]';

export const DashboardPage = () => {
  const identity = useSessionIdentity();
  const { data: stats, isLoading, isError, refetch } = useDashboardQuery('inline');
  const {
    data: clientesPage,
    isLoading: clientesLoading,
    isError: clientesError,
    refetch: refetchClientes,
  } = useClientesQuery(DASHBOARD_CLIENTES_PARAMS);
  const { inventario } = useFunciones();
  const dashboardReady = !isLoading && !isError && stats !== undefined
    && stats.reparacionesPorEstado != null && stats.totalReparaciones !== undefined;
  const taller = dashboardReady ? stats.taller : undefined;
  // El backend manda `dinero: null` a los empleados: sin plata en ninguna parte de Inicio.
  const dinero = dashboardReady ? (stats.dinero ?? null) : null;
  const verPlata = dinero !== null;
  const kpisLoading = !isError && isLoading;
  const kpisError = isError || (!kpisLoading && (!dashboardReady || !taller));
  const clientesTotal = clientesPage?.page?.totalElements;
  const clientes = clientesError || (!clientesLoading && clientesTotal === undefined)
    ? { state: 'error' as const }
    : clientesLoading || clientesTotal === undefined
      ? { state: 'loading' as const }
      : { state: 'ok' as const, total: clientesTotal };
  const cupo = dashboardReady && stats.limiteReparacionesMes != null
    ? { usado: stats.cupoUsadoMes ?? stats.reparacionesEsteMes, limite: stats.limiteReparacionesMes }
    : null;
  const stockBajo = dashboardReady ? stats.articulosStockBajo : undefined;
  const counts = dashboardReady ? stats.reparacionesPorEstado : undefined;
  const total = dashboardReady ? stats.totalReparaciones : undefined;
  const recientes = dashboardReady ? (stats.ultimasReparaciones ?? []) : [];
  const tecnicos = dashboardReady ? (stats.tecnicos ?? []) : [];
  const reparacionesEsteMes = dashboardReady ? stats.reparacionesEsteMes : 0;
  const rowColumns = verPlata ? ROW_COLUMNS_CON_PLATA : ROW_COLUMNS_SIN_PLATA;

  const retryDashboard = () => void refetch();
  const retryKpis = () => {
    void Promise.all([refetch(), refetchClientes()]);
  };

  const today = new Date();
  const showStock = inventario && stockBajo !== undefined && stockBajo > 0;

  return (
    <DashboardLayout title="Inicio" ownHeading>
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
                Resumen de{' '}
                <span className="[overflow-wrap:anywhere]" title={identity.taller}>{identity.taller}</span>.
              </p>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2.5">
            <ExportExcelButton />
          </div>
        </div>

        <AvisosPendientesStrip cantidad={taller?.avisosPendientes ?? 0} />

        <section aria-label="Indicadores del taller" aria-busy={kpisLoading} className="space-y-5">
          {kpisLoading ? (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, index) => <KpiSkeleton key={index} />)}
            </div>
          ) : kpisError || !taller ? (
            <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
              <ErrorState onRetry={retryKpis} message="No pudimos cargar los indicadores del taller." />
            </div>
          ) : (
            <>
              {dinero && <CajaSection dinero={dinero} />}
              <TallerSection
                taller={taller}
                reparacionesEsteMes={reparacionesEsteMes}
                cupo={cupo}
                clientes={clientes}
              />
            </>
          )}
        </section>

        {tecnicos.length > 0 && <TecnicosSection tecnicos={tecnicos} />}

        <DashboardRepairSummary
          counts={counts}
          total={total}
          isLoading={isLoading}
          isError={isError}
          onRetry={retryDashboard}
        />

        <div className={`grid grid-cols-1 items-start gap-3.5 ${showStock ? 'lg:grid-cols-[minmax(0,3fr)_minmax(260px,1fr)]' : ''}`}>
          {/* Ingresos recientes */}
          <div className="min-w-0 overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
            <div className="flex items-center justify-between border-b border-border px-[18px] py-4">
              <div className="text-[18px] font-bold">Ingresos recientes</div>
              <Link to="/reparaciones" className="text-[13px] font-bold hover:underline">
                Ver reparaciones →
              </Link>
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
                  className={`hidden gap-3 border-b border-border px-[18px] py-2.5 font-mono text-[11px] uppercase tracking-[0.1em] text-text-2 sm:grid ${rowColumns}`}
                >
                  <span>Orden</span>
                  <span>Equipo</span>
                  <span>Cliente</span>
                  <span>Estado</span>
                  {verPlata && <span className="text-right">Total</span>}
                </div>
                {recientes.map((r) => (
                  <Link
                    key={r.id}
                    to={`/reparaciones/${r.id}`}
                    aria-label={`Abrir reparación ${ordenLabel(r)} — ${equipoLabel(r)}`}
                    className={`grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 border-b border-border px-[18px] py-3 text-text transition last:border-0 hover:bg-surface-2 hover:text-text focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-[var(--ring)] sm:items-center ${rowColumns}`}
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
                      {verPlata && (
                        <PagoChip
                          estado={r.estado}
                          estadoPago={r.estadoPago}
                          saldo={r.saldo}
                          excedente={r.excedente}
                          requiereRevision={r.requiereRevision}
                        />
                      )}
                    </div>
                    {verPlata && (
                      <div className="col-start-2 row-start-1 min-w-0 justify-self-end text-right font-mono text-[13.5px] font-semibold [overflow-wrap:anywhere] sm:col-auto sm:row-auto sm:whitespace-nowrap"><PrecioReparacion reparacion={r} /></div>
                    )}
                  </Link>
                ))}
              </>
            )}
          </div>

          {showStock && (
            <section aria-labelledby="para-revisar-title" className="flex min-w-0 flex-col gap-3.5 rounded-2xl border border-border bg-surface p-4 shadow-sm">
              <h2 id="para-revisar-title" className="m-0 text-[18px] font-bold">Para revisar</h2>
              <div className="rounded-xl bg-warning-soft p-3.5">
                <span className="min-w-0 text-[14px] leading-[1.45]">
                  <span className="block font-semibold">{stockBajo} artículo{stockBajo === 1 ? '' : 's'} con stock bajo</span>
                  <Link to="/inventario" className="font-bold text-warning hover:text-warning hover:underline">Ver inventario →</Link>
                </span>
              </div>
            </section>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};
