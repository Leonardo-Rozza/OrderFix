import { useEffect, useState, type ReactNode } from 'react';
import { useParams } from 'react-router';
import { getApiErrorBody, hasApiErrorCode } from '../api/errors';
import { Logo } from '../components/Logo';
import { Loader } from '../components/Loader';
import { EstadoBadge } from '../components/EstadoBadge';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { PresupuestoBadge } from '../components/PresupuestoBadge';
import { NOTA_SEGUIMIENTO, PASOS_SEGUIMIENTO, PASO_LABEL_POR_ESTADO, PASO_SEGUIMIENTO } from '../config/estados';
import { calidadLabel, esSinDesglose } from '../config/presupuestos';
import { formatMoney, formatDate, formatDayAndTime } from '../utils/format';
import { ContactoTaller } from '../components/seguimiento/ContactoTaller';
import { useDeviceTheme } from '../hooks/useDeviceTheme';
import { useNoIndex } from '../hooks/useNoIndex';
import { usePageTitle } from '../hooks/usePageTitle';
import { useSeguimientoQuery } from '../api/queries/seguimiento.queries';
import { useResponderPresupuestoMutation } from '../api/mutations/presupuestos.mutations';
import { btnPrimary, btnGhost } from '../components/ui';
import { useRetryAfter } from '../hooks/useRetryAfter';
import type { PresupuestoPublico } from '../types';
import { getHttpStatus } from '../utils/retryAfter';

const Shell = ({ children }: { children: ReactNode }) => (
  <div className="min-h-screen bg-bg text-text">
    <header className="border-b border-border bg-surface">
      <div className="mx-auto flex h-16 max-w-[640px] items-center px-5">
        <Logo size={32} />
      </div>
    </header>
    <main className="mx-auto max-w-[640px] px-5 py-8">{children}</main>
    <footer className="pb-8 text-center text-[12px] text-text-3">Seguimiento de tu equipo · OrdenFix</footer>
  </div>
);

export const SeguimientoPage = () => {
  const { codigo } = useParams();
  useDeviceTheme();
  return <SeguimientoContent key={codigo} codigo={codigo} />;
};

const MENSAJES_CONFLICTO: Record<string, string> = {
  PRESUPUESTO_YA_RESPONDIDO:
    'Este presupuesto ya tenía otra respuesta, así que no la cambiamos. Si querés modificarla, escribile al taller con los botones de contacto de abajo.',
  PRESUPUESTO_NO_RESPONDIBLE:
    'El taller ya no puede tomar esta respuesta porque la reparación avanzó. Consultale con los botones de contacto de abajo.',
  REPARACION_CERRADA:
    'Esta reparación ya está cerrada y no admite respuestas. Consultale al taller con los botones de contacto de abajo.',
};

const SeguimientoContent = ({ codigo }: { codigo: string | undefined }) => {
  const [budgetRefresh, setBudgetRefresh] = useState<'idle' | 'refreshing' | 'failed' | 'ready'>('idle');
  const decisionsBlocked = budgetRefresh === 'refreshing' || budgetRefresh === 'failed';
  const { data, error, isLoading, isError, isFetching, refetch } = useSeguimientoQuery(codigo);
  useNoIndex();
  usePageTitle(data ? `Seguimiento · ${data.taller}` : 'Seguimiento', { brand: !data });
  const presupuesto = data && !data.finalizada ? data.presupuesto : null;
  const [respuestaError, setRespuestaError] = useState<string | null>(null);
  const responder = useResponderPresupuestoMutation(codigo ?? '');
  const [confirmando, setConfirmando] = useState<'aprobar' | 'rechazar' | null>(null);
  const { isCoolingDown, secondsRemaining, startRetryAfter } = useRetryAfter();

  useEffect(() => {
    startRetryAfter(error);
  }, [error, startRetryAfter]);

  const refreshBudget = async () => {
    setBudgetRefresh('refreshing');
    const result = await refetch({ throwOnError: false });
    setBudgetRefresh(result.isSuccess ? 'ready' : 'failed');
  };

  const responderPresupuesto = async (accion: 'aprobar' | 'rechazar') => {
    if (!presupuesto || decisionsBlocked || responder.isPending || isCoolingDown) return;
    setRespuestaError(null);
    try {
      await responder.mutateAsync({ accion, presupuestoId: presupuesto.id });
    } catch (mutationError) {
      startRetryAfter(mutationError);
      const conflicto = MENSAJES_CONFLICTO[getApiErrorBody(mutationError)?.code ?? ''];
      if (conflicto) {
        setRespuestaError(conflicto);
        void refetch();
      }
      if (hasApiErrorCode(mutationError, 'PRESUPUESTO_DESACTUALIZADO')) {
        await refreshBudget();
      }
    }
  };

  if (isLoading) {
    return (
      <Shell>
        <div className="grid place-items-center py-20">
          <Loader size="lg" />
        </div>
      </Shell>
    );
  }

  if ((isError && !decisionsBlocked) || !data) {
    const status = getHttpStatus(error);

    if (status === 429) {
      return (
        <Shell>
          <div className="rounded-2xl border border-border bg-surface p-8 text-center shadow-sm">
            <div className="text-[18px] font-extrabold">Demasiadas consultas</div>
            <p className="mt-2 text-[14px] text-text-2">
              Por seguridad, esperá antes de volver a consultar este seguimiento.
            </p>
            <button
              type="button"
              className={`${btnPrimary} mt-5 w-full sm:w-auto`}
              disabled={isCoolingDown || isFetching}
              onClick={() => void refetch()}
            >
              {isCoolingDown
                ? `Reintentá en ${secondsRemaining} s`
                : isFetching
                  ? 'Consultando…'
                  : 'Volver a consultar'}
            </button>
          </div>
        </Shell>
      );
    }

    return (
      <Shell>
        <div className="rounded-2xl border border-border bg-surface p-8 text-center shadow-sm">
          <div className="text-[18px] font-extrabold">
            {status === 404 ? 'Código no encontrado' : 'No pudimos consultar el seguimiento'}
          </div>
          <p className="mt-2 text-[14px] text-text-2">
            {status === 404
              ? 'Revisá el enlace que te pasó el taller. Si el problema sigue, pedile que te lo pase de nuevo.'
              : 'Intentá de nuevo en unos minutos. Si el problema sigue, contactá al taller directamente.'}
          </p>
          {status !== 404 && (
            <button type="button" className={`${btnPrimary} mt-5 w-full sm:w-auto`} disabled={isFetching} onClick={() => void refetch()}>
              {isFetching ? 'Consultando…' : 'Volver a intentar'}
            </button>
          )}
        </div>
      </Shell>
    );
  }

  if (data.finalizada) {
    return (
      <Shell>
        <div className="ofx-in space-y-4">
          <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
            <div className="text-[12.5px] font-semibold text-text-3 [overflow-wrap:anywhere]">{data.taller}</div>
            <h1 className="mt-1 text-[22px] font-extrabold tracking-tight">Esta reparación ya terminó</h1>
            <p className="mt-2 text-[14px] text-text-2">
              Ya no mostramos el detalle de esta reparación. Si necesitás algo, contactá al taller.
            </p>
          </div>
          <ContactoTaller codigo={data.codigo} telefono={data.tallerTelefono} />
        </div>
      </Shell>
    );
  }

  // Los 12 estados internos colapsan en 5 hitos para el cliente; el badge de
  // arriba ya muestra el estado exacto. Si el flujo se cortó (cancelada /
  // abandonada), la línea de progreso no aplica y se oculta.
  const currentIndex = PASO_SEGUIMIENTO[data.estado] ?? 0;
  const respondido = data.presupuesto?.estado === 'APROBADO' || data.presupuesto?.estado === 'RECHAZADO';
  // Con el presupuesto ya respondido, el bloque de respuesta dice qué sigue.
  const notaEstado = data.estado === 'PRESUPUESTADO' && respondido ? null : (NOTA_SEGUIMIENTO[data.estado] ?? null);
  const flujoCortado = data.estado === 'CANCELADO' || data.estado === 'ABANDONADO';

  return (
    <Shell>
      <div className="ofx-in space-y-4">
        <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
          <div className="text-[12.5px] font-semibold text-text-3 [overflow-wrap:anywhere]">{data.taller}</div>
          <h1 className="mt-1 text-[22px] font-extrabold tracking-tight">
            {data.marca} {data.modelo}
          </h1>
          <div className="mt-3">
            <EstadoBadge estado={data.estado} size="md" />
          </div>
          {notaEstado && (
            <p data-testid="estado-nota" className="mt-3 text-[14px] text-text-2">
              {notaEstado}
            </p>
          )}
        </div>

        {/* Progreso */}
        {!flujoCortado && (
          <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
            <div className="mb-4 text-[13px] font-extrabold uppercase tracking-wide text-text-3">Estado de la reparación</div>
            <ol className="space-y-3">
              {PASOS_SEGUIMIENTO.map((label, i) => {
                const done = i < currentIndex;
                const active = i === currentIndex;
                return (
                  <li key={label} aria-current={active ? 'step' : undefined} className="flex items-center gap-3">
                    <span
                      className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-[12px] font-extrabold"
                      style={{
                        background: done || active ? 'var(--primary)' : 'var(--surface-3)',
                        color: done || active ? 'var(--primary-fg)' : 'var(--text-3)',
                      }}
                    >
                      {done ? '✓' : i + 1}
                    </span>
                    <span className={`text-[14px] ${active ? 'font-extrabold' : done ? 'font-semibold text-text-2' : 'text-text-3'}`}>
                      {active ? (PASO_LABEL_POR_ESTADO[data.estado] ?? label) : label}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        )}

        {/* Datos */}
        <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
          <dl className="space-y-3 text-[14px]">
            <div className="flex justify-between">
              <dt className="text-text-2">Ingresado</dt>
              <dd className="font-semibold">{formatDate(data.fechaIngreso)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-text-2">Entrega estimada</dt>
              <dd className="font-semibold">{data.fechaEstimadaEntrega ? formatDate(data.fechaEstimadaEntrega) : 'A confirmar'}</dd>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-[12px] text-text-2">
              <dt>Código de seguimiento</dt>
              <dd className="max-w-full break-all font-mono select-all">{data.codigo}</dd>
            </div>
          </dl>
        </div>

        {budgetRefresh !== 'idle' && (
          <div role="status" className="rounded-2xl border border-border bg-surface p-6 text-[14px] text-text-2">
            <p>El taller cambió el presupuesto. Revisá la propuesta actualizada antes de aprobarla o rechazarla.</p>
            {budgetRefresh === 'refreshing' && <p className="mt-2">Actualizando presupuesto…</p>}
            {budgetRefresh === 'failed' && (
              <>
                <p className="mt-2">No se pudo actualizar el presupuesto. Las respuestas permanecen bloqueadas hasta que se actualice.</p>
                <button
                  type="button"
                  className={`${btnPrimary} mt-3`}
                  disabled={isFetching || isCoolingDown}
                  onClick={() => void refreshBudget()}
                >
                  {isCoolingDown ? `Volver a intentar en ${secondsRemaining} s` : 'Actualizar presupuesto'}
                </button>
              </>
            )}
          </div>
        )}

        {/* Presupuesto */}
        {data.presupuesto && (
          <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[13px] font-extrabold uppercase tracking-wide text-text-3">Presupuesto</span>
              <PresupuestoBadge estado={data.presupuesto.estado} />
            </div>
            {!esSinDesglose(data.presupuesto.items) && <div className="space-y-1.5">
              {data.presupuesto.items.map((it, i) => (
                <div key={i} className="flex justify-between gap-3 text-[14px]">
                  <span className="min-w-0 text-text-2">
                    {it.cantidad}× {it.descripcion}
                    {calidadLabel(it.calidad) && (
                      <span className="ml-1.5 rounded bg-surface-3 px-1.5 py-0.5 text-[11px] font-bold text-text-3">
                        {calidadLabel(it.calidad)}
                      </span>
                    )}
                  </span>
                  <span className="font-mono font-semibold">{formatMoney(it.cantidad * it.precioUnitario)}</span>
                </div>
              ))}
            </div>}
            <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
              <span className="text-[15px] font-extrabold">Total</span>
              <span className="font-mono text-[18px] font-extrabold text-primary">{formatMoney(data.presupuesto.total)}</span>
            </div>
            {data.presupuesto.observaciones && (
              <p className="mt-2 text-[13px] text-text-3">{data.presupuesto.observaciones}</p>
            )}
            {data.presupuesto.estado === 'PENDIENTE' && data.presupuesto.validoHasta && (
              <p className="mt-2 text-[12.5px] text-text-3">Válido hasta el {formatDate(data.presupuesto.validoHasta)}</p>
            )}
            {data.presupuesto.estado === 'VENCIDO' && (
              <p className="mt-2 text-[12.5px] text-text-3">
                Este presupuesto venció. Pedile uno actualizado al taller con los botones de contacto de abajo.
              </p>
            )}

            {data.presupuesto.estado === 'PENDIENTE' && (
              <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  className={`${btnPrimary} flex-1`}
                  disabled={responder.isPending || isCoolingDown || decisionsBlocked}
                  onClick={() => setConfirmando('aprobar')}
                >
                  Aprobar presupuesto
                </button>
                <button
                  type="button"
                  className={`${btnGhost} flex-1`}
                  disabled={responder.isPending || isCoolingDown || decisionsBlocked}
                  onClick={() => setConfirmando('rechazar')}
                >
                  Rechazar
                </button>
              </div>
            )}
            {data.presupuesto.estado === 'PENDIENTE' && decisionsBlocked && (
              <p className="mt-3 text-center text-[12.5px] font-semibold text-text-2">
                {budgetRefresh === 'refreshing'
                  ? 'Todavía no podés responder: estamos actualizando el presupuesto.'
                  : 'Para responder, primero actualizá el presupuesto.'}
              </p>
            )}
            {respondido && data.presupuesto && <RespuestaRegistrada presupuesto={data.presupuesto} />}
            {respuestaError && (
              <p role="alert" className="mt-3 rounded-lg bg-danger-soft px-3 py-2 text-[13px] font-semibold text-danger-fg">
                {respuestaError}
              </p>
            )}
            {data.presupuesto.estado === 'PENDIENTE' && isCoolingDown && (
              <p role="status" aria-live="polite" className="mt-3 text-center text-[12.5px] font-semibold text-warning">
                Demasiadas solicitudes. Reintentá en {secondsRemaining} s.
              </p>
            )}
          </div>
        )}

        <ContactoTaller codigo={data.codigo} telefono={data.tallerTelefono} />
      </div>
      {data.presupuesto && confirmando && (
        <ConfirmDialog
          isOpen
          tone="primary"
          title={confirmando === 'aprobar' ? 'Aprobar presupuesto' : 'Rechazar presupuesto'}
          message={confirmMessage(confirmando, data.presupuesto)}
          confirmLabel="Confirmar"
          cancelLabel="Volver"
          onClose={() => setConfirmando(null)}
          onConfirm={() => {
            setConfirmando(null);
            void responderPresupuesto(confirmando);
          }}
        />
      )}
    </Shell>
  );
};

const confirmMessage = (accion: 'aprobar' | 'rechazar', presupuesto: PresupuestoPublico): string => {
  if (accion === 'aprobar') {
    return `Vas a aprobar el presupuesto por ${formatMoney(presupuesto.total)}. El taller sigue con la reparación.`;
  }
  return presupuesto.tipo === 'ADICIONAL'
    ? 'Si lo rechazás, el taller sigue solo con lo que ya aprobaste.'
    : 'Si lo rechazás, el taller no repara el equipo y te avisa cuando lo puedas retirar.';
};

const RespuestaRegistrada = ({ presupuesto }: { presupuesto: PresupuestoPublico }) => {
  const aprobado = presupuesto.estado === 'APROBADO';
  const cuando = formatDayAndTime(presupuesto.fechaRespuesta);
  const siguiente = aprobado
    ? 'El taller sigue con la reparación y te avisa cuando esté lista.'
    : presupuesto.tipo === 'ADICIONAL'
      ? 'El taller sigue solo con lo que ya aprobaste.'
      : 'El taller no repara el equipo y te avisa cuando lo puedas retirar.';
  return (
    <div data-testid="respuesta-registrada" className="mt-4 rounded-lg bg-surface-2 px-4 py-3 text-[14px]">
      <p className="font-bold">
        Presupuesto {aprobado ? 'aprobado' : 'rechazado'}
        {cuando ? ` el ${cuando}` : ''}.
      </p>
      <p className="mt-1 text-text-2">{siguiente}</p>
    </div>
  );
};
