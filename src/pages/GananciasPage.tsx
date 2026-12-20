import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { PageToolbar } from '../components/PageToolbar';
import { DateRangePicker, type PeriodRange } from '../components/DateRangePicker';
import { InfoPopover } from '../components/InfoPopover';
import { card } from '../components/ui';
import { useGananciasQuery } from '../api/queries/ganancias.queries';
import { getApiErrorBody, mensajeDeCodigo } from '../api/errors';
import { useAuth } from '../store/auth.store';
import { useUrlSearchParams } from '../hooks/useUrlSearchParams';
import { isIsoDate, setCanonicalSearchParam } from '../lib/urlSearchParams';
import { mesActual, mesAnterior, mesSiguiente, nombreMes, normalizarMes } from '../features/ganancias/mes';
import { useInflacionEstimada } from '../features/ganancias/estimacion';
import { SelectorMes } from '../features/ganancias/components/SelectorMes';
import { ResumenMes } from '../features/ganancias/components/ResumenMes';
import { SinCostoLista } from '../features/ganancias/components/SinCostoLista';
import { ComparacionInflacion } from '../features/ganancias/components/ComparacionInflacion';

const Esqueleto = () => (
  <div role="status" aria-label="Cargando ganancias" className="space-y-4">
    <span className="sr-only">Cargando ganancias…</span>
    <div className={`${card} p-5`} aria-hidden="true">
      <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i}>
            <div className="ofx-skel h-3.5 w-28 rounded" />
            <div className="ofx-skel mt-2 h-7 w-36 max-w-full rounded" />
          </div>
        ))}
      </div>
    </div>
    <div className={`${card} p-5`} aria-hidden="true">
      <div className="ofx-skel h-4 w-40 rounded" />
      <div className="ofx-skel mt-3 h-4 w-full max-w-sm rounded" />
      <div className="ofx-skel mt-2 h-4 w-3/4 max-w-xs rounded" />
    </div>
  </div>
);

export const GananciasPage = () => {
  const { isAdmin } = useAuth();
  // El mes en curso y el día de hoy se fijan al abrir la pantalla: la URL, los botones y el calendario comparten la misma referencia.
  const [actual] = useState(() => mesActual());
  const normalize = useMemo(() => (params: URLSearchParams) => {
    const desde = params.getAll('desde')[0];
    const hasta = params.getAll('hasta')[0];
    // Un rango completo manda sobre el mes; los límites (futuro, largo) los valida el backend.
    if (desde !== undefined && hasta !== undefined && isIsoDate(desde) && isIsoDate(hasta)) {
      params.set('desde', desde);
      params.set('hasta', hasta);
      params.delete('mes');
      return;
    }
    params.delete('desde');
    params.delete('hasta');
    const mes = normalizarMes(params.getAll('mes')[0], actual);
    // El mes en curso es el valor por defecto y no se escribe en la URL.
    setCanonicalSearchParam(params, 'mes', mes, actual);
  }, [actual]);
  const { searchParams, updateSearchParams } = useUrlSearchParams(normalize);
  const desde = searchParams.get('desde');
  const hasta = searchParams.get('hasta');
  const rango = desde !== null && hasta !== null ? { desde, hasta } : undefined;
  // En modo rango, el "mes" de referencia de las flechas es donde termina el rango.
  const mes = rango ? normalizarMes(rango.hasta.slice(0, 7), actual) : (searchParams.get('mes') ?? actual);

  // Último mes pedido: un segundo toque rápido llega antes de que se pinte el primero y debe partir de ahí.
  const ultimoPedido = useRef(mes);
  useLayoutEffect(() => { ultimoPedido.current = mes; }, [mes]);

  const irAlMes = useCallback((destino: string) => {
    ultimoPedido.current = normalizarMes(destino, actual);
    updateSearchParams((next) => {
      next.delete('desde');
      next.delete('hasta');
      setCanonicalSearchParam(next, 'mes', destino, actual);
    });
  }, [actual, updateSearchParams]);
  const irAlAnterior = useCallback(() => irAlMes(mesAnterior(ultimoPedido.current)), [irAlMes]);
  const irAlSiguiente = useCallback(() => irAlMes(mesSiguiente(ultimoPedido.current)), [irAlMes]);
  const elegirRango = useCallback((elegido: PeriodRange) => {
    updateSearchParams((next) => {
      next.delete('mes');
      next.set('desde', elegido.desde);
      next.set('hasta', elegido.hasta);
    });
  }, [updateSearchParams]);

  const [estimar, setEstimar] = useInflacionEstimada();
  const { data, isLoading, isError, error, refetch } = useGananciasQuery(rango ?? { mes, inflacionEstimada: estimar }, isAdmin);
  // Un período que el backend rechaza (ilegible, muy largo, futuro) se explica; no sirve reintentarlo igual.
  const mensajeRango = rango && isError && mensajeDeCodigo(getApiErrorBody(error)?.code);

  if (!isAdmin) {
    return (
      <DashboardLayout title="Ganancias" ownHeading>
        <div className="space-y-4">
          <PageToolbar title="Ganancias" />
          <EmptyState
            title="Las ganancias las ve solo un administrador."
            hint="Si necesitás consultarlas, pedíselas a un administrador del taller."
          />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="Ganancias" ownHeading>
      <div className="space-y-4">
        <PageToolbar title="Ganancias" info={(
          <InfoPopover label="¿Qué incluye?" title="Qué cuenta Ganancias">
            Acá se cuentan los trabajos entregados, no el dinero cobrado: eso está en Cobros.
            Tampoco se restan gastos fijos como alquiler y sueldos.
          </InfoPopover>
        )}>
          {/* Flecha, mes, flecha y selector de rango: una sola fila desde `sm`; en 320 px baja sin romperse. */}
          <div className="flex w-full flex-wrap items-center gap-x-2 gap-y-3 sm:w-auto sm:flex-nowrap">
            <SelectorMes mes={mes} actual={actual} rango={rango} onAnterior={irAlAnterior} onSiguiente={irAlSiguiente} />
            <DateRangePicker
              label="Período"
              value={rango ?? { desde: '', hasta: '' }}
              onApply={elegirRango}
              onClear={() => irAlMes(mes)}
              className="w-full sm:w-auto"
            />
            {rango && (
              <button
                type="button"
                onClick={() => irAlMes(mes)}
                className="inline-flex min-h-11 w-full touch-manipulation items-center justify-center rounded-md px-3 text-[13px] font-bold text-primary transition hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] sm:w-auto"
              >
                Volver al mes
              </button>
            )}
          </div>
        </PageToolbar>

        <div>
          <div className="min-w-0 space-y-4">
            {isLoading ? (
              <Esqueleto />
            ) : isError || !data ? (
              <div className={`${card} overflow-hidden`}>
                {mensajeRango ? (
                  <ErrorState title="No se puede mostrar ese período" message={mensajeRango} />
                ) : (
                  <ErrorState onRetry={() => void refetch()} message="No pudimos cargar las ganancias." />
                )}
              </div>
            ) : data.reparaciones === 0 ? (
              <div className={card}>
                <EmptyState
                  title={rango ? 'No entregaste reparaciones en este período.' : `No entregaste reparaciones en ${nombreMes(mes)}.`}
                  hint="Cuando entregues una, aparece acá."
                />
              </div>
            ) : (
              <>
                <ResumenMes datos={data} />
                {data.sinCosto.length > 0 && <SinCostoLista reparaciones={data.sinCosto} />}
                <ComparacionInflacion datos={data} onIrAlMes={irAlMes} onEstimar={setEstimar} />
              </>
            )}
          </div>

        </div>
      </div>
    </DashboardLayout>
  );
};
