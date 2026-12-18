import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { btnPrimary, btnGhost } from '../components/ui';
import { suscripcionQueryOptions, useSubscriptionExpiry } from '../api/queries/suscripcion.queries';

const POLL_MS = 4000;
const TIMEOUT_MS = 60000; // dejamos de reintentar tras 1 min

/**
 * Página de retorno de MercadoPago (/suscripcion/resultado).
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
      const ok = d?.plan === 'PRO' && d?.estado === 'ACTIVA';
      if (ok || timedOut || query.state.status === 'error') return false;
      return POLL_MS;
    },
  });
  // Volver por historial puede traer un PRO anterior en caché. El resultado
  // requiere una lectura exitosa de este montaje, incluso si esa caché está fresca.
  const confirmado = isFetchedAfterMount && isSuccess && sus?.plan === 'PRO' && sus?.estado === 'ACTIVA';
  // Si la consulta falla (agotados los retries), mostramos el estado de "no
  // confirmado" con reintento en vez de dejar el spinner girando hasta el timeout.
  const polling = !confirmado && !timedOut && !isError;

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
                Tu suscripción quedó activa. Ahora tenés reparaciones ilimitadas y todas las funciones PRO.
              </p>
              <button type="button" className={`${btnPrimary} mt-6 w-full`} onClick={() => navigate('/dashboard')}>
                Ir al inicio
              </button>
            </>
          ) : polling ? (
            <>
              <span className="mx-auto block h-12 w-12 animate-spin rounded-full border-4 border-surface-3 border-t-primary" />
              <h1 className="mt-4 text-[20px] font-extrabold">Confirmando tu suscripción…</h1>
              <p className="mt-2 text-[14px] text-text-2">
                Estamos esperando la confirmación de MercadoPago. Esto puede tardar unos segundos, no cierres esta pantalla.
              </p>
            </>
          ) : (
            <PagoSinConfirmar onRetry={reintentar} onPlanes={() => navigate('/planes')} />
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};

/** El retorno de Mercado Pago no pudo confirmar PRO: explica qué hacer si el cobro ya se hizo. */
export const PagoSinConfirmar = ({ onRetry, onPlanes }: { onRetry: () => void; onPlanes: () => void }) => (
  <>
    <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-warning-soft text-warning">
      <svg viewBox="0 0 24 24" width={28} height={28} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 9v4m0 4h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
      </svg>
    </span>
    <h1 className="mt-4 text-[20px] font-extrabold">Todavía no pudimos confirmarlo</h1>
    <p className="mt-2 text-[14px] text-text-2">
      Si Mercado Pago te cobró, esperá unos minutos y volvé a revisar desde Planes: la confirmación puede demorar.
    </p>
    <p className="mt-2 text-[14px] text-text-2">
      Si pasa un rato y PRO sigue sin activarse, escribí a soporte con la fecha del pago.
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
