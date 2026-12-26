import { useEffect, useRef } from 'react';
import { Tooltip } from '../../../components/Tooltip';
import type { Avance } from '../avance';
import type { EstadoReparacion } from '../types';

type Variante = 'tarjeta' | 'lista' | 'detalle';

const BASE = 'inline-flex touch-manipulation items-center gap-1.5 font-bold transition focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-60';

const CLASES: Record<Variante, string> = {
  tarjeta: `${BASE} ml-auto min-h-11 max-w-full rounded-btn border border-border-strong bg-surface px-3 py-2 text-[12px] text-text-2 hover:border-primary hover:text-primary`,
  // On phones the button is plain text on its own line; from lg it is the small bordered button of the column.
  lista: `${BASE} pointer-events-auto min-h-11 rounded-btn px-2 text-[13px] text-text-2 hover:text-primary lg:min-h-8 lg:border lg:border-border-strong lg:bg-surface lg:px-3 lg:text-[12px]`,
  detalle: `${BASE} mb-2.5 min-h-11 w-full justify-center rounded-btn bg-primary py-3 text-[14px] text-primary-fg shadow-sm hover:bg-primary-hover sm:min-h-0`,
};

/**
 * Botón de avanzar: dice a qué estado lleva, con el punto de su color. El mismo texto en la
 * tarjeta, la lista y el detalle, y la explicación (qué significa y en qué etapa cae) al apuntarlo.
 */
export const AvanzarBoton = ({
  avance, variante, orden, disabled, busy, onAvanzar, onPreview,
}: {
  avance: Avance;
  variante: Variante;
  /** Número de la reparación: distingue un botón de otro cuando hay varios en pantalla. */
  orden?: string;
  disabled: boolean;
  busy?: boolean;
  onAvanzar: (origen: HTMLElement) => void;
  /** Avisa qué estado se está por elegir mientras el botón tiene el mouse o el foco. */
  onPreview?: (destino: EstadoReparacion | null) => void;
}) => {
  const previewing = useRef(false);
  const preview = (destino: EstadoReparacion | null) => {
    previewing.current = destino !== null;
    onPreview?.(destino);
  };
  // The card goes away after the refetch without a blur: the mark must not stay on the stage.
  useEffect(() => () => {
    if (previewing.current) onPreview?.(null);
    // Only on unmount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Tooltip
      content={(
        <>
          <p className="m-0 font-semibold">{avance.descripcion}</p>
          {avance.faseLabel && <p className="m-0 mt-0.5 text-text-3">Etapa: {avance.faseLabel}</p>}
        </>
      )}
    >
      {(tip) => (
        <button
          type="button"
          aria-label={orden ? `${avance.label}: ${orden}` : undefined}
          aria-describedby={tip['aria-describedby']}
          aria-busy={busy}
          disabled={disabled}
          className={CLASES[variante]}
          onClick={(event) => {
            preview(null);
            onAvanzar(event.currentTarget);
          }}
          onPointerDown={tip.onPointerDown}
          onPointerEnter={(event) => {
            tip.onPointerEnter(event);
            if (event.pointerType !== 'touch' && event.pointerType !== 'pen') preview(avance.destino);
          }}
          onPointerLeave={() => { tip.onPointerLeave(); preview(null); }}
          onFocus={(event) => { tip.onFocus(event); preview(avance.destino); }}
          onBlur={() => { tip.onBlur(); preview(null); }}
        >
          {/* On the solid button of the detail the dot would only add noise next to the primary colour. */}
          {variante !== 'detalle' && (
            <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ background: avance.cssVar }} />
          )}
          <span className="min-w-0 text-left">{avance.label}</span>
          <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
            <path d="m9 6 6 6-6 6" />
          </svg>
        </button>
      )}
    </Tooltip>
  );
};
