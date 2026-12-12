/**
 * Logging out re-renders the route guards, which redirect to /login without
 * navigation state. While the lazy /login route loads, that redirect can win
 * over the page's own navigation and drop its notice. The handoff keeps that
 * state in memory only (never persisted), so the login screen shows it once,
 * whichever of the two navigations lands.
 */
let pending: unknown = null;

export const handOffLoginState = (state: unknown): void => {
  pending = state;
};

export const peekLoginHandoff = (): unknown => pending;

export const clearLoginHandoff = (): void => {
  pending = null;
};
