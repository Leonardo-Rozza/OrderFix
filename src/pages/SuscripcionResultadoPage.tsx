import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { btnPrimary, btnGhost } from '../components/ui';
import { getRenovacionPro } from '../utils/renovacionPro';
import { suscripcionQueryOptions, useSubscriptionExpiry } from '../api/queries/suscripcion.queries';
import type { Suscripcion } from '../types';
import { formatCalendarDate, paidAccessLabel } from '../utils/subscriptionPresentation';

const POLL_MS = 4000;
const TIMEOUT_MS = 60000; // dejamos de reintentar tras 1 min

/** Mercado Pago rechazó el pago de una suscripción viva: esperar no lo va a cambiar en esta pantalla. */
const fueRechazado = (sus: Suscripcion | undefined) => sus?.cobroRechazado === true && getRenovacionPro(sus) !== null;

/** Quien canceló sigue siendo PRO por lo que ya pagó: volver a activar se confirma cuando la renovación vuelve. */
const quedoActiva = (sus: Suscripcion | undefined) =>
  sus?.plan === 'PRO' && sus.estado === 'ACTIVA' && sus.renovacionCancelada !== true;

/**
 * Página de retorno de Mercado Pago (/suscripcion/resultado).
 * Re-consulta GET /suscripcion hasta confirmar PRO (el webhook puede tardar).
 */
export const SuscripcionResultadoPage = () => {
  const navigate = useNavigate();
  const client = useQueryClient();
  useSubscriptionExpiry();
  const [timedOut, setTimedOut] = useState(false);

  const { data: sus, isError, isSuccess, isFetchedAfterMount, refetch } = useQuery({
    ...suscripcionQueryOptions(client),
    refetchOnMount: 'always',
    refetchInterval: (query) => {
      const d = query.state.data;
      if (quedoActiva(d) || fueRechazado(d) || timedOut || query.state.status === 'error') return false;
      return POLL_MS;
    },
  });
  // Volver por historial puede traer un PRO anterior en caché. El resultado
  // requiere una lectura exitosa de este montaje, incluso si esa caché está fresca.
  const confirmado = isFetchedAfterMount && isSuccess && quedoActiva(sus);
  // Si la consulta falla (agotados los retries), mostramos el estado de "no
  // confirmado" con reintento en vez de dejar el spinner girando hasta el timeout.
  const rechazado = isFetchedAfterMount && isSuccess && !confirmado && fueRechazado(sus);
  const proximoCobro = formatCalendarDate(sus?.proximoCobro);
  const polling = !confirmado && !rechazado && !timedOut && !isError;

  // Dejar de reintentar tras TIMEOUT_MS (el efecto se reinicia al volver a pollear).
  useEffect(() => {
    if (!polling) return;
    const t = setTimeout(() => setTimedOut(true), TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [polling]);

  const reintentar = () => {
    setTimedOut(false);
    refetch();
  };

  return (
    <DashboardLayout title="Suscripción" ownHeading>
      <div className="ofx-in mx-auto grid max-w-[480px] place-items-center py-10 text-center">
        <div className="w-full rounded-2xl border border-border bg-surface p-8 shadow-sm">
          {confirmado ? (
            <>
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-success-soft text-success">
                <svg viewBox="0 0 24 24" width={28} height={28} fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 6 9 17l-5-5" />
                </svg>
              </span>
              <h1 className="mt-4 text-[20px] font-extrabold">Ya sos PRO</h1>
              <p className="mt-2 text-[14px] text-text-2">
                Tu suscripción quedó activa.{proximoCobro ? ` El próximo cobro es el ${proximoCobro}.` : ''} Ahora tenés reparaciones ilimitadas y todas las funciones PRO.
              </p>
              <button type="button" className={`${btnPrimary} mt-6 w-full`} onClick={() => navigate('/dashboard')}>
                Ir al inicio
              </button>
            </>
          ) : rechazado ? (
            <PagoRechazado onPlanes={() => navigate('/planes')} onRetry={reintentar} />
          ) : polling ? (
            <>
              <span className="mx-auto block h-12 w-12 animate-spin rounded-full border-4 border-surface-3 border-t-primary" />
              <h1 className="mt-4 text-[20px] font-extrabold">Confirmando tu suscripción…</h1>
              <p className="mt-2 text-[14px] text-text-2">
                Estamos esperando la confirmación de Mercado Pago. Esto puede tardar unos segundos, no cierres esta pantalla.
              </p>
            </>
          ) : (
            <PagoSinConfirmar hasta={sus?.renovacionCancelada === true ? paidAccessLabel(sus) : null} onRetry={reintentar} onPlanes={() => navigate('/planes')} />
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};

const IconoAviso = () => (
  <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-warning-soft text-warning">
    <svg viewBox="0 0 24 24" width={28} height={28} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 9v4m0 4h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
    </svg>
  </span>
);

/** Sin esto la pantalla decía «no pudimos confirmarlo» y mandaba a soporte por una tarjeta sin saldo. */
const PagoRechazado = ({ onRetry, onPlanes }: { onRetry: () => void; onPlanes: () => void }) => (
  <>
    <IconoAviso />
    <h1 className="mt-4 text-[20px] font-extrabold">Mercado Pago rechazó el pago</h1>
    <p className="mt-2 text-[14px] text-text-2">
      PRO no se activó. El taller sigue igual que antes.
    </p>
    <p className="mt-2 text-[14px] text-text-2">
      Revisá el medio de pago en Mercado Pago. Si preferís empezar de nuevo, cancelá la suscripción desde tu plan y contratala otra vez.
    </p>
    <div className="mt-6 flex flex-col gap-3">
      <button type="button" className={btnPrimary} onClick={onPlanes}>
        Ver mi plan
      </button>
      <button type="button" className={btnGhost} onClick={onRetry}>
        Volver a consultar
      </button>
    </div>
  </>
);

interface PagoSinConfirmarProps {
  /** Hasta cuándo sigue PRO quien estaba volviendo a activar la renovación. */
  hasta?: string | null;
  onRetry: () => void;
  onPlanes: () => void;
}

/** El retorno de Mercado Pago no pudo confirmar PRO: explica qué hacer si el cobro ya se hizo. */
export const PagoSinConfirmar = ({ hasta, onRetry, onPlanes }: PagoSinConfirmarProps) => (
  <>
    <IconoAviso />
    <h1 className="mt-4 text-[20px] font-extrabold">Todavía no pudimos confirmarlo</h1>
    <p className="mt-2 text-[14px] text-text-2">
      {hasta
        ? `Seguís con PRO hasta el ${hasta}. Si ya confirmaste en Mercado Pago, volvé a consultar en unos minutos.`
        : 'Si Mercado Pago te cobró, esperá unos minutos y volvé a revisar desde Planes: la confirmación puede demorar.'}
    </p>
    <p className="mt-2 text-[14px] text-text-2">
      {hasta
        ? 'Si no llegaste a terminar, podés volver a activar la renovación desde tu plan.'
        : 'Si pasa un rato y PRO sigue sin activarse, escribí a soporte con la fecha del pago.'}
    </p>
    <div className="mt-6 flex flex-col gap-3">
      <button type="button" className={btnPrimary} onClick={onRetry}>
        Reintentar
      </button>
      <button type="button" className={btnGhost} onClick={onPlanes}>
        Ver planes
      </button>
    </div>
  </>
);
