import { EmptyState } from '../../../components/EmptyState';
import { ErrorState } from '../../../components/ErrorState';
import { card } from '../../../components/ui';
import { useGananciasQuery } from '../../../api/queries/ganancias.queries';
import { getApiErrorBody, mensajeDeCodigo } from '../../../api/errors';
import { useAuth } from '../../../store/auth.store';
import { nombreMes } from '../../ganancias/mes';
import { useInflacionEstimada } from '../../ganancias/estimacion';
import { ResumenMes } from '../../ganancias/components/ResumenMes';
import { SinCostoLista } from '../../ganancias/components/SinCostoLista';
import { VentasMostrador } from '../../ganancias/components/VentasMostrador';
import { ComparacionInflacion } from '../../ganancias/components/ComparacionInflacion';
import type { PeriodoControl } from '../usePeriodoNumeros';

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

/** Ganancias: what the repairs delivered in the shared period earned. Administrators only. */
export const GananciasTab = ({ periodo }: { periodo: PeriodoControl }) => {
  const { isAdmin } = useAuth();
  const { mes, rango, irAlMes } = periodo;
  const [estimar, setEstimar] = useInflacionEstimada();
  const { data, isLoading, isError, error, refetch } = useGananciasQuery(rango ?? { mes, inflacionEstimada: estimar }, isAdmin);
  // A period the backend rejects (unreadable, too long, in the future) is explained; retrying it would fail the same way.
  const mensajeRango = rango && isError && mensajeDeCodigo(getApiErrorBody(error)?.code);

  return (
    <div className="min-w-0 space-y-4">
      {isLoading ? (
        <Esqueleto />
      ) : isError || !data ? (
        <div className={`${card} overflow-hidden`}>
          {mensajeRango ? (
            <ErrorState title="No se puede mostrar ese período" message={mensajeRango} />
          ) : (
            <ErrorState error={error} onRetry={() => void refetch()} message="No pudimos cargar las ganancias." />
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
      {data?.ventas && data.ventas.cantidad > 0 && <VentasMostrador ventas={data.ventas} />}
    </div>
  );
};
