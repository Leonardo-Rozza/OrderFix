import { cancellationMessage } from '../utils/subscriptionPresentation';
import { buildFeatures, courtesyLabel, getStatus } from '../utils/planStatus';
import { useState } from 'react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { PageHeader } from '../components/PageHeader';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ErrorState } from '../components/ErrorState';
import { Loader } from '../components/Loader';
import { useSuscripcionQuery } from '../api/queries/suscripcion.queries';
import { useIniciarPagoProMutation, useCancelarSuscripcionMutation } from '../api/mutations/pagos.mutations';
import { useAuth } from '../store/auth.store';
import { formatPrecioPro } from '../utils/precioPro';
import { getOfertaPro } from '../utils/ofertaPro';

const CheckIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" width={17} height={17} fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M20 6 9 17l-5-5" />
  </svg>
);
const CrossIcon = () => (
  <svg viewBox="0 0 24 24" width={17} height={17} fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-text-3 opacity-70">
    <path d="M18 6 6 18M6 6l12 12" />
  </svg>
);

const FeatureRow = ({ value, label, accent }: { value: string | boolean; label: string; accent?: boolean }) => (
  <div className="flex items-center gap-2.5 text-[13.5px]">
    {value === true ? (
      <CheckIcon className="shrink-0 text-success" />
    ) : value === false ? (
      <CrossIcon />
    ) : (
      <span className={`min-w-[17px] shrink-0 font-mono text-[12px] font-extrabold ${accent ? 'text-primary' : 'text-text-3'}`}>{value}</span>
    )}
    <span className={value === false ? 'text-text-3' : 'font-semibold'}>{label}</span>
  </div>
);

const MOTIVO_CONTRATACION_APAGADA = 'La contratación de PRO no está disponible por el momento.';

export const PlanesPage = () => {
  const { data: sus, isPending, isError, isFetching, refetch } = useSuscripcionQuery();
  const { isAdmin } = useAuth();
  const iniciarPago = useIniciarPagoProMutation();
  const cancelar = useCancelarSuscripcionMutation();
  const [confirmCancel, setConfirmCancel] = useState(false);

  if (isPending) {
    return (
      <DashboardLayout title="Planes">
        <div
          role="status"
          className="flex min-h-[320px] flex-col items-center justify-center gap-4 text-center"
        >
          <Loader size="lg" />
          <div>
            <div className="text-[15px] font-extrabold">Verificando tu plan…</div>
            <div className="mt-1 text-[13px] text-text-3">Estamos consultando las capacidades actuales del taller.</div>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  if (isError || !sus || !sus.funciones) {
    return (
      <DashboardLayout title="Planes">
        <div className="rounded-2xl border border-border bg-surface shadow-sm">
          <ErrorState
            title="No pudimos verificar tu plan"
            message="No habilitamos funciones hasta confirmar la suscripción. Revisá tu conexión e intentá otra vez."
            onRetry={() => refetch()}
          />
        </div>
      </DashboardLayout>
    );
  }

  const plan = sus.plan;
  const usados = sus.reparacionesEsteMes;
  const limite = sus.limiteReparacionesMes;
  const pct = limite ? Math.min(100, Math.round((usados / limite) * 100)) : 0;
  const cerca = limite !== null && usados >= limite * 0.8;
  const esTrial = sus.estado === 'TRIAL';
  const proActivo = plan === 'PRO' && sus.estado === 'ACTIVA';
  const proSuspendido = plan === 'PRO' && (sus.estado === 'VENCIDA' || sus.estado === 'CANCELADA');
  const cortesia = proActivo ? courtesyLabel(sus) : null;
  const features = buildFeatures(sus);
  const status = getStatus(sus);
  const oferta = getOfertaPro(sus);
  const precioPro = oferta ? formatPrecioPro(oferta.precioMensual, oferta.moneda) : null;
  const puedeContratar = isAdmin && oferta?.contratacionDisponible === true && !proActivo;
  const contratacionApagada = isAdmin && oferta?.contratacionDisponible === false && !proActivo;
  const textoContratar = proSuspendido ? 'Contratar PRO' : esTrial ? 'Activar PRO ahora' : 'Suscribirme a PRO';

  const suscribir = () => {
    if (puedeContratar && !iniciarPago.isPending) iniciarPago.mutate();
  };

  return (
    <DashboardLayout title="Planes" ownHeading>
      <div className="space-y-5">
        <PageHeader
          title={isAdmin ? 'Elegí el plan para tu taller' : 'El plan de tu taller'}
          description={isAdmin
            ? 'Empezá gratis. PRO incluye inventario, cobros manuales y varios empleados.'
            : 'El titular administra la suscripción. Acá podés consultar las funciones y el uso del taller.'}
        />

        <div className={`rounded-xl border px-4 py-3.5 ${status.className}`}>
          <div className="text-[14px] font-extrabold">{status.title}</div>
          <div className="mt-1 text-[12.5px] font-semibold opacity-85">{status.detail}</div>
        </div>

        {/* Consumo del plan FREE */}
        {plan === 'FREE' && sus.estado === 'ACTIVA' && limite !== null && (
          <div className={`rounded-xl border p-4 ${cerca ? 'border-warning bg-warning-soft' : 'border-border bg-surface'}`}>
            <div className="flex items-center justify-between gap-3">
              <div className="text-[14px] font-extrabold">
                Vas {usados} de {limite} reparaciones este mes
              </div>
              <div className="font-mono text-[13px] font-bold text-text-2">{pct}%</div>
            </div>
            <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-surface-3">
              <div
                className="h-full rounded-full transition-all"
                style={{ width: `${pct}%`, background: cerca ? 'var(--warning)' : 'var(--primary)' }}
              />
            </div>
            <div className="mt-2 text-[12.5px] text-text-2">
              El plan gratis permite cargar hasta {limite} reparaciones por mes.
            </div>
          </div>
        )}

        {/* Comparativa */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* FREE */}
          <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
            <h2 className="text-[16px] font-extrabold">Plan gratis</h2>
            <div className="mt-0.5 text-[13px] text-text-3">
              {esTrial ? 'Lo que queda al terminar la prueba' : 'Para arrancar a ordenarte'}
            </div>
            <div className="my-4">
              <span className="text-[36px] font-extrabold tracking-tight">Gratis</span>
            </div>
            {esTrial ? (
              <div className="w-full rounded-xl bg-surface-2 py-3 text-center text-[13px] font-semibold text-text-3">
                Al terminar la prueba
              </div>
            ) : (
              <button
                type="button"
                disabled
                className={`w-full rounded-xl py-3 text-[14px] font-bold ${plan === 'FREE' ? 'bg-surface-3 text-text-2' : 'border border-border-strong bg-surface text-text-3'}`}
              >
                {plan === 'FREE' ? 'Tu plan actual' : 'Plan gratis'}
              </button>
            )}
            <div className="mt-5 flex flex-col gap-2.5">
              {features.map((f) => (
                <FeatureRow key={f.label} value={f.free} label={f.label} />
              ))}
            </div>
          </div>

          {/* PRO */}
          <div className={`relative rounded-2xl border-2 bg-surface p-6 shadow-md ${proSuspendido ? 'border-warning' : 'border-primary'}`}>
            <span className={`absolute -top-3 left-6 rounded-full px-3 py-1 text-[11.5px] font-extrabold tracking-wide ${proSuspendido ? 'border border-warning bg-warning-soft text-warning' : 'bg-primary text-primary-fg'}`}>
              {proActivo ? 'TU PLAN' : proSuspendido ? (sus.estado === 'CANCELADA' ? 'CANCELADO' : 'VENCIDO') : esTrial ? 'PRUEBA ACTIVA' : 'RECOMENDADO'}
            </span>
            <div className="flex items-center gap-2">
              <h2 className="text-[16px] font-extrabold">PRO</h2>
              <svg viewBox="0 0 24 24" width={17} height={17} fill="var(--primary)" stroke="none">
                <path d="M5 16 3 6l5.5 4L12 4l3.5 6L21 6l-2 10z" />
              </svg>
            </div>
            <div className="mt-0.5 text-[13px] text-text-3">Todo lo que tu taller necesita</div>
            <div className="my-4">
              {cortesia ? (
                <div className="text-[18px] font-extrabold leading-tight text-success">{cortesia}</div>
              ) : precioPro ? (
                <>
                  <div className="break-words text-[30px] font-extrabold leading-tight tracking-tight">{precioPro}</div>
                  <div className="mt-1 text-[13px] font-semibold text-text-3">por mes</div>
                </>
              ) : (
                <div className="rounded-xl border border-border bg-surface-2 p-3 text-[13px] text-text-2">
                  <p className="font-bold">Precio y contratación no disponibles</p>
                  <p className="mt-1">No pudimos confirmar la oferta PRO. Las funciones de tu plan se mantienen.</p>
                  <button
                    type="button"
                    onClick={() => void refetch()}
                    disabled={isFetching}
                    className="mt-2 min-h-11 rounded-md px-1 font-bold text-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:opacity-60"
                  >
                    {isFetching ? 'Consultando…' : 'Reintentar oferta PRO'}
                  </button>
                </div>
              )}
            </div>
            {proActivo ? (
              <div className="space-y-2">
                <button type="button" disabled className="w-full rounded-xl bg-surface-3 py-3 text-[14px] font-bold text-text-2">
                  Tu plan actual
                </button>
                {isAdmin && !cortesia && sus.renovacionCancelada !== true && (
                  <button
                    type="button"
                    onClick={() => setConfirmCancel(true)}
                    className="w-full rounded-xl py-2 text-[12.5px] font-bold text-text-3 transition hover:text-danger"
                  >
                    Cancelar renovación
                  </button>
                )}
              </div>
            ) : puedeContratar ? (
              <button
                type="button"
                onClick={suscribir}
                disabled={iniciarPago.isPending}
                aria-busy={iniciarPago.isPending}
                className="w-full rounded-xl bg-primary py-3 text-[14px] font-bold text-primary-fg shadow-sm transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:opacity-60"
              >
                {iniciarPago.isPending ? 'Redirigiendo…' : textoContratar}
              </button>
            ) : !isAdmin ? (
              <div className="rounded-xl bg-surface-3 px-3 py-3 text-center text-[12.5px] font-semibold text-text-2">
                La suscripción la gestiona el titular del taller.
              </div>
            ) : contratacionApagada ? (
              <div className="space-y-2">
                <button
                  type="button"
                  aria-disabled="true"
                  aria-describedby="contratacion-apagada"
                  className="w-full cursor-not-allowed rounded-xl bg-primary py-3 text-[14px] font-bold text-primary-fg opacity-60"
                >
                  {textoContratar}
                </button>
                <p id="contratacion-apagada" className="rounded-xl bg-surface-3 px-3 py-3 text-center text-[12.5px] font-semibold text-text-2">
                  {MOTIVO_CONTRATACION_APAGADA}
                </p>
              </div>
            ) : null}
            <div className="mt-5 flex flex-col gap-2.5">
              {features.map((f) => (
                <FeatureRow key={f.label} value={f.pro} label={f.label} accent />
              ))}
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        isOpen={confirmCancel && isAdmin && proActivo && sus.renovacionCancelada !== true}
        title="Cancelar renovación"
        message={cancellationMessage(sus)}
        confirmLabel="Cancelar renovación"
        cancelLabel="Seguir con PRO"
        loading={cancelar.isPending}
        onClose={() => setConfirmCancel(false)}
        onConfirm={async () => {
          if (!isAdmin || !proActivo || sus.renovacionCancelada === true || cancelar.isPending) return;
          try {
            await cancelar.mutateAsync();
            setConfirmCancel(false);
          } catch {
            // La mutation ya informa el fallo; el diálogo queda abierto para reintentar.
          }
        }}
      />
    </DashboardLayout>
  );
};
