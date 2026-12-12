/** Regla única de "pantalla chica": la página de reparaciones y la precarga eligen la misma vista. */
export const MOBILE_VIEWPORT_QUERY = '(max-width: 1023px)';

/** Sin `matchMedia` (tests, entornos antiguos) se asume escritorio. */
export const isMobileViewport = () => window.matchMedia?.(MOBILE_VIEWPORT_QUERY).matches ?? false;
