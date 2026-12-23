import { useEffect, useState } from 'react';

/**
 * Alto que el teclado del celular le tapa a la pantalla. Safari y Chrome no achican la página cuando aparece, así que
 * una lista que llega hasta abajo necesita este espacio para poder mostrar su final.
 */
export const useKeyboardInset = () => {
  const [inset, setInset] = useState(0);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => {
      // Con zoom el viewport visual también se achica, pero no hay teclado.
      const covered = viewport.scale > 1.01 ? 0 : window.innerHeight - viewport.height - viewport.offsetTop;
      setInset(Math.max(0, Math.round(covered)));
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    };
  }, []);

  return inset;
};
