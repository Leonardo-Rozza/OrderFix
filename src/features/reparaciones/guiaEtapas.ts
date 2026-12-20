import { ESTADOS, FASES, TRANSICIONES, type EstadoMeta } from '../../config/estados';
import type { EstadoReparacion } from './types';

export interface GuiaEstado {
  estado: EstadoReparacion;
  label: string;
  cssVar: string;
  /** El estado al que lleva "avanzar"; `null` si desde acá no hay camino normal. */
  sigue: string | null;
  /** Los demás destinos permitidos. */
  tambien: string[];
}

export interface GuiaEtapa {
  key: string;
  label: string;
  descripcion: string;
  estados: GuiaEstado[];
}

/** Las etapas del tablero con, por estado, adónde puede ir: todo sale de ESTADOS, TRANSICIONES y FASES. */
export const guiaEtapas = (): GuiaEtapa[] =>
  FASES.map((fase) => ({
    key: fase.key,
    label: fase.label,
    descripcion: fase.descripcion,
    estados: fase.estados.map((estado) => {
      const { next, label, cssVar } = ESTADOS[estado];
      const destinos = TRANSICIONES[estado];
      const sigue = next && destinos.includes(next) ? next : null;
      return {
        estado,
        label,
        cssVar,
        sigue: sigue ? ESTADOS[sigue].label : null,
        tambien: destinos.filter((destino) => destino !== sigue).map((destino) => ESTADOS[destino].label),
      };
    }),
  }));

/** El camino normal de punta a punta: desde que ingresa, siguiendo siempre el próximo estado. */
export const caminoNormal = (): { estado: EstadoReparacion; label: string; cssVar: string }[] => {
  const camino = [];
  let estado: EstadoReparacion | null = 'INGRESADO';
  while (estado) {
    const { label, cssVar, next }: EstadoMeta = ESTADOS[estado];
    camino.push({ estado, label, cssVar });
    estado = next;
  }
  return camino;
};
