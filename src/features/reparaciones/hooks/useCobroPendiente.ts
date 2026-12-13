import { authStore } from '../../../store/auth.store';
import { chargeAccount, readPendingCharge } from '../../../utils/pendingCharge';

/** ¿Hay un cobro de esta orden guardado a medias en la pestaña? Si el storage no se puede leer, se asume que sí. */
export const useCobroPendiente = (reparacionId: number): boolean => {
  const auth = authStore();
  const chargeScope = chargeAccount(auth.token, auth.isAuthenticated);
  if (!chargeScope) return false;
  try {
    return readPendingCharge(chargeScope, reparacionId) !== null;
  } catch {
    // The modal explains blocked storage recovery without allowing a new POST.
    return true;
  }
};
