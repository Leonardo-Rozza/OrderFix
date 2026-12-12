import { useEffect, useState } from 'react';
import { useNavigation } from 'react-router';

/** Tiempo mínimo de espera antes de mostrar la barra: una navegación rápida no parpadea. */
const SHOW_AFTER_MS = 150;

/** Barra fina decorativa en el borde superior mientras el router carga la siguiente pantalla. */
export const NavigationProgress = () => {
  const pending = useNavigation().state !== 'idle';
  const [delayed, setDelayed] = useState(false);

  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => setDelayed(true), SHOW_AFTER_MS);
    return () => {
      clearTimeout(timer);
      setDelayed(false);
    };
  }, [pending]);

  if (!pending || !delayed) return null;
  return (
    <div data-testid="navigation-progress" aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[200] h-0.5 overflow-hidden">
      <div className="ofx-progress h-full w-1/3 bg-primary" />
    </div>
  );
};
