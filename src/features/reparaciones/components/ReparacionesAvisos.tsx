import type { RefObject } from 'react';
import { getEstadoMeta, type FaseMeta } from '../../../config/estados';
import type { EstadoReparacion } from '../types';

export interface AvisoTransicion {
  order: string;
  fase: FaseMeta;
  estado: EstadoReparacion;
}

interface AvisoCambioEstadoProps {
  aviso: AvisoTransicion;
  botonRef: RefObject<HTMLButtonElement | null>;
  onVerFase: (faseKey: string) => void;
  onCerrar: () => void;
}

/** Confirma el cambio de estado y ofrece ir a la etapa de destino. */
export const AvisoCambioEstado = ({ aviso, botonRef, onVerFase, onCerrar }: AvisoCambioEstadoProps) => (
  <div role="status" className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-primary bg-primary-soft px-4 py-3 text-[13px] text-primary-soft-fg">
    <span>{aviso.order} pasó a {getEstadoMeta(aviso.estado).label.toLowerCase()}.</span>
    <button ref={botonRef} type="button" onClick={() => onVerFase(aviso.fase.key)} className="min-h-11 rounded-lg px-2 font-bold underline underline-offset-4 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]">
      Ver {aviso.fase.label}
    </button>
    <button type="button" aria-label="Cerrar aviso de cambio de estado" onClick={() => onCerrar()} className="ml-auto min-h-11 rounded-lg px-2 font-semibold">Cerrar</button>
  </div>
);

interface AvisoContadoresProps {
  fetching: boolean;
  onRetry: () => void;
}

/** Los contadores de etapas no se pudieron actualizar. */
export const AvisoContadores = ({ fetching, onRetry }: AvisoContadoresProps) => (
  <div role="alert" className="flex flex-wrap items-center gap-2 rounded-lg border border-warning bg-warning-soft px-3 py-2 text-[13px] text-warning">
    <span>No pudimos actualizar los contadores.</span>
    <button type="button" disabled={fetching} onClick={() => onRetry()} className="min-h-11 rounded-lg px-2 font-bold underline">Reintentar contadores</button>
  </div>
);
