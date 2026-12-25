import { useState } from 'react';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorState } from '../../../components/ErrorState';
import { FeatureLocked } from '../../../components/FeatureLocked';
import { SoloLecturaBanner } from '../../../components/SoloLecturaBanner';
import { DatosCobroCard } from '../../../components/DatosCobroCard';
import { sideColumnXl } from '../../../components/ui';
import { useCajaQuery } from '../../../api/queries/cobros.queries';
import { getApiErrorBody, mensajeDeCodigo } from '../../../api/errors';
import { METODOS, metodoLabel } from '../../../config/cobros';
import { formatMoney, formatDate } from '../../../utils/format';
import { hoyIso, rangoDeCobros } from '../periodo';
import { useAccesoNumeros } from '../useAccesoNumeros';
import type { PeriodoControl } from '../usePeriodoNumeros';
import { EntroSalio } from './EntroSalio';

// Encabezado y filas usan las mismas clases: así las columnas quedan siempre alineadas.
const COLUMNAS = {
  reparacion: 'flex-1 sm:flex-[3]',
  metodo: 'sm:flex-[1] sm:min-w-[120px]',
  monto: 'w-[110px] sm:w-auto sm:flex-[1] sm:min-w-[110px] sm:text-right',
} as const;

/** Cobros: what came in during the shared period. An employee sees today only, without a period. */
export const CobrosTab = ({ periodo }: { periodo: PeriodoControl }) => {
  const { isAdmin, cobrosHabilitado, lecturaPlan, conCierre, soloHoy, perfil } = useAccesoNumeros();
  // Today is fixed when the tab opens, like the month in progress.
  const [hoy] = useState(() => hoyIso());
  const { desde, hasta } = rangoDeCobros(periodo, hoy);
  // The calendar only builds valid ranges; an inverted one arrives through an old link.
  const rangoInvalido = desde > hasta;
  const { data, isLoading, isError, error, refetch } = useCajaQuery(
    soloHoy ? {} : { desde, hasta },
    cobrosHabilitado && (isAdmin || soloHoy) && (soloHoy || !rangoInvalido),
  );
  // A period the API rejects (too long, in the future) is explained: retrying it would fail the same way.
  const mensajePeriodo = !soloHoy && isError && mensajeDeCodigo(getApiErrorBody(error)?.code);

  const conteo = data
    ? `${data.cantidad} cobro${data.cantidad === 1 ? '' : 's'} · ${formatDate(data.desde)}${data.hasta !== data.desde ? ` → ${formatDate(data.hasta)}` : ''}`
    : '';

  if (!cobrosHabilitado) {
    return (
      <FeatureLocked
        titulo="Cobros es una función PRO"
        detalle="El registro manual de cobros por período, los datos para cobrar y el resumen digital de cada reparación están disponibles en el plan PRO."
      />
    );
  }

  if (!isAdmin && !soloHoy) {
    return perfil.isPending ? (
      <div role="status" aria-label="Cargando cobros" className="ofx-skel h-24 rounded-2xl" />
    ) : perfil.isError ? (
      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
        <ErrorState error={perfil.error} onRetry={() => void perfil.refetch()} message="No pudimos verificar tu acceso a la caja." />
      </div>
    ) : (
      <EmptyState
        title="La caja la ve solo un administrador."
        hint="Igual podés registrar el cobro desde cada reparación."
      />
    );
  }

  return (
    <div className="space-y-4">
      {lecturaPlan && <SoloLecturaBanner seccion="Cobros" />}
      <div className={sideColumnXl}>
        <div className="min-w-0 space-y-4">
          {soloHoy && (
            <p role="note" className="rounded-xl border border-border bg-surface-2 px-4 py-3 text-[13px] font-semibold text-text-2">
              Ves solo la caja de hoy. La caja completa la ve un administrador.
            </p>
          )}
          {!soloHoy && rangoInvalido ? (
            <p
              role="alert"
              className="rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-[13px] font-semibold text-danger-fg"
            >
              La fecha “Desde” no puede ser posterior a “Hasta”. Corregí el rango para consultar los cobros.
            </p>
          ) : (
            <>
              {/* Resumen */}
              <section aria-label="Resumen de cobros" aria-busy={isLoading}>
                {isLoading ? (
                  <div
                    className="grid grid-cols-1 gap-3.5 sm:grid-cols-2"
                    role="status"
                    aria-live="polite"
                    aria-label="Cargando resumen de cobros"
                  >
                    <span className="sr-only">Cargando resumen de cobros…</span>
                    <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm" aria-hidden="true">
                      <div className="ofx-skel h-4 w-24 rounded" />
                      <div className="ofx-skel mt-2 h-9 w-40 rounded" />
                      <div className="ofx-skel mt-2 h-3.5 w-52 max-w-full rounded" />
                    </div>
                    <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm" aria-hidden="true">
                      <div className="ofx-skel mb-3 h-4 w-20 rounded" />
                      <div className="space-y-2.5">
                        {METODOS.map((metodo) => (
                          <div key={metodo.key} className="flex justify-between">
                            <div className="ofx-skel h-4 w-20 rounded" />
                            <div className="ofx-skel h-4 w-16 rounded" />
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : isError || !data ? (
                  <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
                    {mensajePeriodo ? (
                      <ErrorState title="No se puede mostrar ese período" message={mensajePeriodo} />
                    ) : (
                      <ErrorState error={error} onRetry={() => void refetch()} message="No pudimos cargar el resumen de cobros." />
                    )}
                  </div>
                ) : (
                  <div className={`grid grid-cols-1 gap-3.5 ${soloHoy ? 'sm:grid-cols-2' : ''}`}>
                    {/* The administrator's total is already in the Cobros card above; only an employee has no card. */}
                    {soloHoy && (
                      <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
                        <div className="text-[13px] font-bold text-text-2">Cobrado hoy</div>
                        <div className="mt-1 font-mono text-[30px] font-extrabold tracking-tight text-success">{formatMoney(data.totalCobrado)}</div>
                        <div className="mt-1 text-[12.5px] text-text-3">{conteo}</div>
                      </div>
                    )}
                    <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
                      <div className="text-[13px] font-bold text-text-2">Por método</div>
                      {!soloHoy && <div className="mb-2 mt-0.5 text-[12.5px] text-text-3">{conteo}</div>}
                      <div className={`space-y-1.5 ${soloHoy ? 'mt-2' : ''}`}>
                        {METODOS.map((metodo) => (
                          <div key={metodo.key} className="flex justify-between text-[13.5px]">
                            <span className="text-text-2">{metodo.label}</span>
                            <span className="font-mono font-bold">{formatMoney(data.porMetodo[metodo.key] ?? 0)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </section>

              {data && <EntroSalio caja={data} conCierre={conCierre} />}

              {/* Lista de cobros */}
              <section
                aria-labelledby="cobros-registrados-title"
                aria-busy={isLoading}
                className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm"
              >
                <div className="border-b border-border px-4 py-3">
                  <h2 id="cobros-registrados-title" className="text-[15px] font-extrabold text-text">
                    Cobros registrados
                  </h2>
                </div>
                <div className="flex items-center gap-3 border-b border-border px-4 py-2.5 text-[11.5px] font-extrabold uppercase tracking-wide text-text-3">
                  <div className={`min-w-0 ${COLUMNAS.reparacion}`}>Origen y fecha</div>
                  <div className={`hidden sm:block ${COLUMNAS.metodo}`}>Método</div>
                  <div className={`text-right ${COLUMNAS.monto}`}>Monto</div>
                </div>
                {isLoading ? (
                  <>
                    <p role="status" aria-live="polite" className="sr-only">Cargando cobros registrados…</p>
                    {Array.from({ length: 4 }).map((_, index) => (
                      <div key={index} className="flex items-center gap-3 border-b border-border px-4 py-3 last:border-0" aria-hidden="true">
                        <div className="ofx-skel h-4 flex-1 rounded" />
                      </div>
                    ))}
                  </>
                ) : isError || !data ? (
                  mensajePeriodo
                    ? <ErrorState title="No se puede mostrar ese período" message={mensajePeriodo} />
                    : <ErrorState error={error} onRetry={() => void refetch()} message="No pudimos cargar los cobros registrados." />
                ) : data.cobros.length === 0 ? (
                  <EmptyState
                    title={soloHoy ? 'No hay cobros hoy' : 'No hay cobros en el período'}
                    hint={soloHoy ? 'Cuando se registre uno, aparece acá.' : 'Probá con otro rango de fechas.'}
                  />
                ) : (
                  data.cobros.map((cobro) => (
                    <div key={cobro.id} className="flex items-center gap-3 border-b border-border px-4 py-3 last:border-0">
                      <div className={`min-w-0 ${COLUMNAS.reparacion}`}>
                        <div className="text-[13.5px] font-semibold">{cobro.ventaNumero ? `Venta N.º ${cobro.ventaNumero}` : `Reparación #${cobro.reparacionId}`}</div>
                        <div className="min-w-0 break-words text-[12px] text-text-3">
                          {formatDate(cobro.fecha)}
                          <span className="sm:hidden"> · {metodoLabel(cobro.metodo)}</span>
                          {cobro.registradoPorNombre && ` · ${cobro.registradoPorNombre}`}
                        </div>
                        {cobro.referencia && (
                          <div className="mt-1 min-w-0 break-all text-[12px] font-semibold text-text-2">
                            Referencia: <span className="font-mono">{cobro.referencia}</span>
                          </div>
                        )}
                        {cobro.observaciones && (
                          <div className="mt-1 min-w-0 break-words text-[12px] text-text-3">
                            Observación: {cobro.observaciones}
                          </div>
                        )}
                      </div>
                      <div className={`hidden text-[13px] text-text-2 sm:block ${COLUMNAS.metodo}`}>{metodoLabel(cobro.metodo)}</div>
                      <div className={`text-right font-mono text-[13.5px] font-bold ${COLUMNAS.monto}`}>{formatMoney(cobro.monto)}</div>
                    </div>
                  ))
                )}
              </section>
            </>
          )}
        </div>

        <div className="min-w-0 space-y-4">
          <DatosCobroCard soloLectura={lecturaPlan} />
        </div>
      </div>
    </div>
  );
};
