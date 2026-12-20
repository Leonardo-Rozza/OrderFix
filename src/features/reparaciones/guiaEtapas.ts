import { ESTADOS, FASES, TRANSICIONES } from '../../config/estados';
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
