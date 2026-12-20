import { faseDe, getEstadoMeta } from '../../config/estados';
import { transicionesDe } from './reparacion';
import type { EstadoReparacion, Reparacion } from './types';

/** Lo que el botón de avanzar le dice al usuario sobre su destino. */
export interface Avance {
  destino: EstadoReparacion;
  /** Texto del botón: el mismo en la tarjeta, la lista y el detalle. */
  label: string;
  descripcion: string;
  /** Color del estado de destino (variable CSS). */
  cssVar: string;
  /** Etapa del tablero a la que llega; `null` si el estado no está en ninguna. */
  faseLabel: string | null;
}

/** Entregar es la única acción que no es "pasar a": además cierra la reparación. */
export const etiquetaAvance = (destino: EstadoReparacion): string =>
  destino === 'ENTREGADO' ? 'Entregar equipo' : `Pasar a ${getEstadoMeta(destino).label}`;

export const avanceHacia = (destino: EstadoReparacion): Avance => {
  const meta = getEstadoMeta(destino);
  return {
    destino,
    label: etiquetaAvance(destino),
    descripcion: meta.descripcion,
    cssVar: meta.cssVar,
    faseLabel: faseDe(destino)?.label ?? null,
  };
};

/** El avance del camino normal, sólo si desde este estado la transición está permitida. */
export const avanceDe = (r: Pick<Reparacion, 'estado' | 'transicionesPermitidas'>): Avance | null => {
  const siguiente = getEstadoMeta(r.estado).next;
  return siguiente && transicionesDe(r).includes(siguiente) ? avanceHacia(siguiente) : null;
};
