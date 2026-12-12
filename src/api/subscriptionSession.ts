import { authStore } from '../store/auth.store';
import { chargeGeneration } from '../utils/pendingCharge';
import { sessionKey } from '../utils/jwt';

/** Scope fence only; server authorization and entitlement remain authoritative. */
export interface SubscriptionSession {
  /** `sid` of the session; unaffected by token renewals. */
  sessionId: string | null;
  authenticated: boolean;
  generation: number;
}
export const captureSubscriptionSession = (): SubscriptionSession => {
  const auth = authStore.getState();
  return { sessionId: sessionKey(auth.token), authenticated: auth.isAuthenticated, generation: chargeGeneration() };
};
export const isSubscriptionSessionCurrent = (session: SubscriptionSession) => {
  const auth = authStore.getState();
  return sessionKey(auth.token) === session.sessionId && auth.isAuthenticated === session.authenticated
    && chargeGeneration() === session.generation;
};
