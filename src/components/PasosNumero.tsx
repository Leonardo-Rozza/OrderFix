import { useEffect, useRef } from 'react';

/** Espera antes de repetir al mantener apretado, y ritmo de la repetición. */
const ESPERA_MS = 400;
const RITMO_MS = 70;

const boton = 'grid touch-manipulation select-none place-items-center text-text-3 transition-colors hover:bg-surface-3 hover:text-primary active:bg-primary-soft active:text-primary-soft-fg disabled:pointer-events-none disabled:opacity-40';

const Flecha = ({ arriba = false }: { arriba?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round"
    aria-hidden="true" className="h-[18px] w-[18px] sm:h-3.5 sm:w-3.5">
    <path d={arriba ? 'm6 15 6-6 6 6' : 'm6 9 6 6 6-6'} />
  </svg>
);

interface Props {
  onPaso: (paso: 1 | -1) => void;
  disabled?: boolean;
}

/**
 * Flechas para subir y bajar un número. En la computadora van una arriba de la otra; en el celular, lado a
 * lado y del tamaño del dedo. Quedan fuera del Tab: con el teclado se usan las flechas dentro del campo.
 */
export const PasosNumero = ({ onPaso, disabled = false }: Props) => {
  const espera = useRef<number | undefined>(undefined);
  const repitio = useRef(false);
  const ultimoPaso = useRef(onPaso);
  useEffect(() => { ultimoPaso.current = onPaso; });

  const soltar = () => window.clearTimeout(espera.current);
  useEffect(() => soltar, []);
  useEffect(() => { if (disabled) soltar(); }, [disabled]);

  const apretar = (paso: 1 | -1) => {
    soltar();
    repitio.current = false;
    const repetir = () => {
      repitio.current = true;
      ultimoPaso.current(paso);
      espera.current = window.setTimeout(repetir, RITMO_MS);
    };
    espera.current = window.setTimeout(repetir, ESPERA_MS);
  };

  const propsDe = (paso: 1 | -1) => ({
    type: 'button' as const,
    tabIndex: -1,
    disabled,
    onPointerDown: (event: React.PointerEvent) => { if (event.button === 0) apretar(paso); },
    onPointerUp: soltar,
    onPointerLeave: soltar,
    onPointerCancel: soltar,
    onContextMenu: (event: React.MouseEvent) => event.preventDefault(),
    // El toque suma al soltar, así deslizar la pantalla desde el botón no cambia el número.
    onClick: () => {
      if (!repitio.current) onPaso(paso);
      repitio.current = false;
    },
  });

  return (
    <div className="absolute inset-y-px right-px flex w-[88px] flex-row-reverse divide-x divide-x-reverse divide-border overflow-hidden rounded-r-[calc(var(--r-md)-1px)] border-l border-border sm:w-8 sm:flex-col sm:divide-x-0 sm:divide-y">
      <button {...propsDe(1)} aria-label="Sumar 1" className={`${boton} w-11 sm:min-h-0 sm:w-full sm:flex-1`}><Flecha arriba /></button>
      <button {...propsDe(-1)} aria-label="Restar 1" className={`${boton} w-11 sm:min-h-0 sm:w-full sm:flex-1`}><Flecha /></button>
    </div>
  );
};
