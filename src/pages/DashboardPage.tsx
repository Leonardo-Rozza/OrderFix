import { DashboardLayout } from '../layouts/DashboardLayout';
import { EstadoBadge } from '../components/EstadoBadge';
import { ErrorState } from '../components/ErrorState';
import { ModuleInfo } from '../components/ModuleInfo';
import { CajaPanel, ParaResolver, RielTaller, TallerPanel, TecnicosPanel, fechaDeHoy, titularDelTaller } from '../features/inicio';
import { equipoLabel, clienteLabel, ordenLabel, PrecioReparacion } from '../features/reparaciones';
import { PagoChip } from '../components/PagoChip';
import { ExportExcelButton } from '../components/ExportExcelButton';
import { useDashboardQuery } from '../api/queries/dashboard.queries';
import { useClientesQuery } from '../features/clientes';
import { DASHBOARD_CLIENTES_PARAMS } from '../config/lists';
import { useFunciones } from '../api/queries/suscripcion.queries';
import { useSessionIdentity } from '../hooks/useSessionIdentity';
import { Link } from 'react-router';
import { btnPrimary } from '../components/ui';

const ROW_COLUMNS_CON_DINERO = 'sm:grid-cols-[124px_minmax(0,1.5fr)_minmax(0,1fr)_190px_104px]';
const ROW_COLUMNS_SIN_DINERO = 'sm:grid-cols-[124px_minmax(0,1.5fr)_minmax(0,1fr)_190px]';

export const DashboardPage = () => {
  const identity = useSessionIdentity();
  const { data: stats, isLoading, isError, error, refetch } = useDashboardQuery('inline');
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
  // El backend manda `dinero: null` a los empleados: sin dinero en ninguna parte de Inicio.
  const dinero = dashboardReady ? (stats.dinero ?? null) : null;
  const verDinero = dinero !== null;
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
  const rowColumns = verDinero ? ROW_COLUMNS_CON_DINERO : ROW_COLUMNS_SIN_DINERO;

  const retryDashboard = () => void refetch();
  const retryKpis = () => {
    void Promise.all([refetch(), refetchClientes()]);
  };

  const stockPendiente = inventario ? (stockBajo ?? 0) : 0;
  const titular = taller && total !== undefined
    ? titularDelTaller({ total, activas: taller.activas, atrasadas: taller.atrasadas, listos: taller.listosParaRetirar })
    : null;

  return (
    <DashboardLayout title="Inicio" ownHeading>
      <div className="space-y-7">
        <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          <div className="min-w-0 max-w-full">
            {isLoading ? (
              <div role="status" aria-label="Cargando el estado del taller" className="space-y-2">
                <div className="ofx-skel h-9 w-[420px] max-w-full rounded lg:h-12" />
                <div className="ofx-skel h-9 w-56 max-w-full rounded lg:h-12" />
              </div>
            ) : (
              <h1 className="m-0 max-w-full font-display text-[32px] uppercase leading-[0.95] [overflow-wrap:anywhere] sm:text-[44px] lg:text-[56px]">
                {titular ? titular.principal : identity.taller}
                {titular?.detalle && (
                  <>
                    <span className="sr-only">, </span>
                    <span className={`block ${titular.detalle.urgente ? 'text-danger-fg' : 'text-text-3'}`}>{titular.detalle.texto}</span>
                  </>
                )}
              </h1>
            )}
            <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1">
              <p className="m-0 text-[15px] text-text-2 [overflow-wrap:anywhere]">
                {fechaDeHoy(new Date())}{identity.isLoading ? null : ` en ${identity.taller}`}
              </p>
              <ModuleInfo module="inicio" />
            </div>
            {total === 0 && (
              <Link to="/reparaciones?nuevo=1" className={`${btnPrimary} mt-5 hover:text-primary-fg`}>Cargar la primera reparación</Link>
            )}
          </div>
          <ExportExcelButton />
        </header>

        <RielTaller counts={counts} total={total} isLoading={isLoading} isError={isError} error={error} onRetry={retryDashboard} />

        <section aria-label="Indicadores del taller" aria-busy={kpisLoading}>
          {kpisLoading ? (
            <div className="grid gap-4 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, index) => <div key={index} className="ofx-skel h-56 rounded-2xl" />)}
            </div>
          ) : kpisError || !taller ? (
            <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
              <ErrorState error={error} onRetry={retryKpis} message="No pudimos cargar los indicadores del taller." />
            </div>
          ) : (
            <div className={`grid gap-4 ${dinero ? 'lg:grid-cols-2 xl:grid-cols-[1.25fr_1fr_1fr]' : 'lg:grid-cols-2'}`}>
              <ParaResolver taller={taller} stockBajo={stockPendiente} />
              {dinero && <CajaPanel dinero={dinero} />}
              <TallerPanel taller={taller} reparacionesEsteMes={reparacionesEsteMes} cupo={cupo} clientes={clientes} />
            </div>
          )}
        </section>

        <div className={`grid items-start gap-4 ${tecnicos.length > 0 ? 'xl:grid-cols-[minmax(0,1fr)_400px]' : ''}`}>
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
              <ErrorState error={error} onRetry={retryDashboard} message="No pudimos cargar los ingresos recientes." />
            ) : !dashboardReady ? (
              <ErrorState error={error} onRetry={retryDashboard} message="No pudimos cargar los ingresos recientes." />
            ) : recientes.length === 0 ? (
              <div className="px-[18px] py-7 text-center">
                <p className="text-[14px] font-bold">Todavía no hay reparaciones</p>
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
                  {verDinero && <span className="text-right">Total</span>}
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
                      {verDinero && (
                        <PagoChip
                          estado={r.estado}
                          estadoPago={r.estadoPago}
                          saldo={r.saldo}
                          excedente={r.excedente}
                          requiereRevision={r.requiereRevision}
                        />
                      )}
                    </div>
                    {verDinero && (
                      <div className="col-start-2 row-start-1 min-w-0 justify-self-end text-right font-mono text-[13.5px] font-semibold [overflow-wrap:anywhere] sm:col-auto sm:row-auto sm:whitespace-nowrap"><PrecioReparacion reparacion={r} /></div>
                    )}
                  </Link>
                ))}
              </>
            )}
          </div>

          {tecnicos.length > 0 && <TecnicosPanel tecnicos={tecnicos} />}
        </div>
      </div>
    </DashboardLayout>
  );
};
