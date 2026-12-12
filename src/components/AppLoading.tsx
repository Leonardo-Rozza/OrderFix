import { Loader } from './Loader';

/** Pantalla completa mientras la app arranca o se recarga por una versión nueva. */
export const AppLoading = ({ label = 'Cargando…' }: { label?: string }) => (
  <div className="grid min-h-dvh place-items-center bg-bg" role="status" aria-live="polite">
    <Loader size="lg" />
    <span className="sr-only">{label}</span>
  </div>
);
