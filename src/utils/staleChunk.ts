// Tras un deploy, la URL de un chunk viejo devuelve index.html y el import
// dinámico se rechaza. Cada navegador redacta el error a su manera.
const STALE_CHUNK_PATTERNS = [
  /Failed to fetch dynamically imported module/i, // Chrome
  /error loading dynamically imported module/i, // Firefox
  /Importing a module script failed/i, // Safari
  /'text\/html' is not a valid JavaScript MIME type/i, // Safari
  /Unable to preload CSS/i, // Vite
];

const RELOAD_KEY = 'ordenfix:chunk-reload';
/** Una segunda falla dentro de esta ventana ya no recarga: evita bucles. */
const RELOAD_WINDOW_MS = 60_000;

export const isStaleChunkError = (error: unknown): boolean => {
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  return STALE_CHUNK_PATTERNS.some((pattern) => pattern.test(message));
};

/**
 * Reserva la única recarga automática de la ventana. Devuelve false sin conexión,
 * si ya hubo una recarga reciente o si sessionStorage no permite garantizar que
 * no habrá bucle.
 */
export const claimChunkReload = (now = Date.now()): boolean => {
  if (navigator.onLine === false) return false;
  try {
    const last = Number(sessionStorage.getItem(RELOAD_KEY));
    if (last && now - last < RELOAD_WINDOW_MS) return false;
    sessionStorage.setItem(RELOAD_KEY, String(now));
    return true;
  } catch {
    return false;
  }
};
