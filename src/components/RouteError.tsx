import { useEffect, useState } from 'react';
import { useRouteError, useNavigate, isRouteErrorResponse } from 'react-router';
import * as Sentry from '@sentry/react';
import { Logo } from './Logo';
import { btnPrimary, btnGhost } from './ui';
import { AppLoading } from './AppLoading';
import { claimChunkReload, isStaleChunkError } from '../utils/staleChunk';

/** Pantalla de error amigable (errorElement del router) en lugar de la cruda de React Router. */
export const RouteError = () => {
  const error = useRouteError();
  const navigate = useNavigate();

  const staleChunk = isStaleChunkError(error);
  // Una versión nueva dejó sin servir el chunk viejo: se recarga una única vez.
  const [reloading] = useState(() => staleChunk && claimChunkReload());

  useEffect(() => {
    if (reloading) {
      window.location.reload();
      return;
    }
    // Reporta a Sentry los errores de render capturados por el router.
    if (error) Sentry.captureException(error);
  }, [error, reloading]);

  if (reloading) return <AppLoading label="Actualizando la aplicación…" />;

  const detalle = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : 'Error inesperado';

  return (
    <div className="grid min-h-dvh min-w-0 place-items-center bg-bg px-4 py-6 text-text sm:px-6">
      <div className="ofx-in w-full min-w-0 max-w-[440px] rounded-2xl border border-border bg-surface p-5 text-center shadow-sm sm:p-8">
        <div className="mb-5 flex justify-center">
          <Logo size={40} withText={false} />
        </div>
        <h1 className="text-[20px] font-extrabold">Algo salió mal</h1>
        <p className="mt-2 text-[14px] text-text-2">
          {staleChunk
            ? 'Hay una versión nueva de la aplicación y no pudimos cargar esta pantalla. Reintentá para actualizarla.'
            : 'Tuvimos un problema al mostrar esta pantalla. Podés reintentar o volver al inicio.'}
        </p>
        {!staleChunk && (
          <pre className="ofx-scroll mt-4 max-h-28 min-w-0 max-w-full overflow-auto whitespace-pre-wrap break-words rounded-lg bg-surface-2 p-3 text-left font-mono text-[12px] text-text-3">
            {detalle}
          </pre>
        )}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <button type="button" className={btnPrimary} onClick={() => window.location.reload()}>
            Reintentar
          </button>
          <button type="button" className={btnGhost} onClick={() => navigate('/dashboard')}>
            Ir al inicio
          </button>
        </div>
      </div>
    </div>
  );
};
