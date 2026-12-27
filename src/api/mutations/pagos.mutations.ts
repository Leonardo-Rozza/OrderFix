import { CanceledError } from 'axios';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../axios';
import { SUSCRIPCION_KEY } from '../queries/suscripcion.queries';
import type { CheckoutResponse, Suscripcion } from '../../types';
import { getErrorMessage, showError, showSuccess } from '../../utils/toast';
import { reconcileSuscripcionDegraded } from '../cacheConsistency';
import { captureSubscriptionSession, isSubscriptionSessionCurrent } from '../subscriptionSession';
import { paidAccessLabel } from '../../utils/subscriptionPresentation';
import { openCheckout } from '../../utils/checkoutRedirect';
import { guardarMotivoPago, motivoDe } from '../../features/planes/retornoPago';

// Inicia la suscripción PRO en Mercado Pago y devuelve la URL de checkout.
const iniciarPagoPro = async (): Promise<CheckoutResponse> => {
  const { data } = await apiClient.post<CheckoutResponse>('/pagos/suscripcion');
  return data;
};

/**
 * Hook para arrancar el upgrade a PRO. Al tener éxito redirige a Mercado Pago
 * (initPoint). El 502 (proveedor de pagos caído / no habilitado) se avisa por toast.
 */
export const useIniciarPagoProMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: iniciarPagoPro,
    onSuccess: (data) => {
      guardarMotivoPago(motivoDe(queryClient.getQueryData<Suscripcion>(SUSCRIPCION_KEY)));
      // Un link ausente o que no sea https nunca se abre: se avisa en lugar de navegar.
      if (!openCheckout(data?.initPoint)) {
        showError('No pudimos abrir el pago. Probá de nuevo en un momento.');
      }
    },
    onError: (error) => {
      showError(getErrorMessage(error, 'No pudimos iniciar el pago, probá de nuevo en un momento.'));

      const status =
        error && typeof error === 'object' && 'response' in error
          ? (error as { response?: { status?: number } }).response?.status
          : undefined;
      if (status === 409) {
        void queryClient.invalidateQueries({ queryKey: SUSCRIPCION_KEY });
      }
    },
  });
};

// Cancel renewal; the server decides whether paid PRO access remains.
export const useCancelarSuscripcionMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const session = captureSubscriptionSession();
      if (!session.authenticated || !session.sessionId) throw new CanceledError('Cancellation requires a current session');
      const { data } = await apiClient.post<Suscripcion>('/pagos/suscripcion/cancelar', undefined, {
        subscriptionSession: session,
      });
      return { suscripcion: data, session };
    },
    onSuccess: async ({ suscripcion, session }) => {
      const current = () => isSubscriptionSessionCurrent(session);
      if (!current()) throw new CanceledError('Subscription mutation session changed');
      await reconcileSuscripcionDegraded(queryClient, suscripcion, current);
      if (!current()) throw new CanceledError('Subscription mutation session changed');
      if (suscripcion.estado === 'TRIAL') {
        showSuccess('Suscripción cancelada. Tu prueba PRO sigue igual.');
      } else if (suscripcion.plan === 'FREE') {
        showSuccess('Suscripción cancelada. El taller queda en el plan gratis.');
      } else if (suscripcion.renovacionCancelada === true) {
        const expiry = paidAccessLabel(suscripcion);
        showSuccess(expiry ? `Renovación cancelada. Seguís con PRO hasta el ${expiry}.` : 'Renovación cancelada. Seguís con PRO hasta el final del período que ya pagaste.');
      }
    },
    onError: (error) => {
      if (error && typeof error === 'object' && 'config' in error) {
        const session = (error as { config?: { subscriptionSession?: ReturnType<typeof captureSubscriptionSession> } }).config?.subscriptionSession;
        if (session && !isSubscriptionSessionCurrent(session)) return;
      }
      if (error && typeof error === 'object' && 'code' in error && error.code === 'ERR_CANCELED') return;
      showError(getErrorMessage(error, 'No se pudo cancelar la suscripción.'));
    },
  });
};
