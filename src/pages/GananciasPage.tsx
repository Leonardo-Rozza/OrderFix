import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { PageToolbar } from '../components/PageToolbar';
import { card, sideColumnXl } from '../components/ui';
import { useGananciasQuery } from '../api/queries/ganancias.queries';
import { useAuth } from '../store/auth.store';
import { useUrlSearchParams } from '../hooks/useUrlSearchParams';
import { setCanonicalSearchParam } from '../lib/urlSearchParams';
import { mesActual, mesAnterior, mesSiguiente, nombreMes, normalizarMes } from '../features/ganancias/mes';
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
  // El mes en curso se fija al abrir la pantalla: la URL y los botones comparten la misma referencia.
  const [actual] = useState(() => mesActual());
  const normalize = useMemo(() => (params: URLSearchParams) => {
    const mes = normalizarMes(params.getAll('mes')[0], actual);
    // El mes en curso es el valor por defecto y no se escribe en la URL.
    setCanonicalSearchParam(params, 'mes', mes, actual);
  }, [actual]);
  const { searchParams, updateSearchParams } = useUrlSearchParams(normalize);
  const mes = searchParams.get('mes') ?? actual;

  // Último mes pedido: un segundo toque rápido llega antes de que se pinte el primero y debe partir de ahí.
  const ultimoPedido = useRef(mes);
  useLayoutEffect(() => { ultimoPedido.current = mes; }, [mes]);

  const irAlMes = useCallback((destino: string) => {
    ultimoPedido.current = normalizarMes(destino, actual);
    updateSearchParams((next) => setCanonicalSearchParam(next, 'mes', destino, actual));
  }, [actual, updateSearchParams]);
  const irAlAnterior = useCallback(() => irAlMes(mesAnterior(ultimoPedido.current)), [irAlMes]);
  const irAlSiguiente = useCallback(() => irAlMes(mesSiguiente(ultimoPedido.current)), [irAlMes]);

  const { data, isLoading, isError, refetch } = useGananciasQuery(mes, isAdmin);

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
        <PageToolbar title="Ganancias">
          <SelectorMes mes={mes} actual={actual} onAnterior={irAlAnterior} onSiguiente={irAlSiguiente} />
        </PageToolbar>

        <div className={sideColumnXl}>
          <div className="min-w-0 space-y-4">
            {isLoading ? (
              <Esqueleto />
            ) : isError || !data ? (
              <div className={`${card} overflow-hidden`}>
                <ErrorState onRetry={() => void refetch()} message="No pudimos cargar las ganancias." />
              </div>
            ) : data.reparaciones === 0 ? (
              <div className={card}>
                <EmptyState
                  title={`No entregaste reparaciones en ${nombreMes(mes)}.`}
                  hint="Cuando entregues una, aparece acá."
                />
              </div>
            ) : (
              <>
                <ResumenMes datos={data} />
                {data.sinCosto.length > 0 && <SinCostoLista reparaciones={data.sinCosto} />}
                <ComparacionInflacion datos={data} onIrAlMes={irAlMes} />
              </>
            )}
          </div>

          <aside
            role="note"
            aria-labelledby="alcance-ganancias-title"
            className="rounded-xl border border-border bg-surface-2 px-4 py-3 text-[12.5px] leading-relaxed text-text-2 sm:px-5"
          >
            <h2 id="alcance-ganancias-title" className="font-extrabold text-text">Qué cuenta Ganancias</h2>
            <p className="mt-1">
              Acá se cuentan los trabajos entregados, no el dinero cobrado: eso está en Cobros.
              Tampoco se restan gastos fijos como alquiler y sueldos.
            </p>
          </aside>
        </div>
      </div>
    </DashboardLayout>
  );
};
