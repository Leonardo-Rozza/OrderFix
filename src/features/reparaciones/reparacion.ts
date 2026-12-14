import { ESTADOS_CERRADOS, transicionesDesde } from '../../config/estados';
import type { Foto, MomentoFoto } from '../../types';
import type { EstadoReparacion, Reparacion } from './types';

/** Etiqueta del equipo de una reparación (campos denormalizados del backend). */
export const equipoLabel = (r: Reparacion): string => {
  const label = `${r.equipoMarca ?? ''} ${r.equipoModelo ?? ''}`.trim();
  return label || `Equipo #${r.equipoId}`;
};

/** Número de orden visible (ORD-2026-0042); fallback #id para datos previos al contrato. */
export const ordenLabel = (r: Pick<Reparacion, 'id' | 'numeroOrden'>): string =>
  r.numeroOrden ?? `#${r.id}`;

/** Etiqueta del cliente de una reparación. */
export const clienteLabel = (r: Reparacion): string => {
  const label = `${r.clienteNombre ?? ''} ${r.clienteApellido ?? ''}`.trim();
  return label || 'Sin cliente';
};

/**
 * URLs de las fotos de un momento dado. Normaliza el formato viejo del
 * contrato (string[] sin momento → se asume INGRESO) para no romper con
 * datos guardados antes de la migración.
 */
export const fotosPorMomento = (fotos: Reparacion['fotos'], momento: MomentoFoto): string[] =>
  (fotos ?? [])
    .map((f): Foto => (typeof f === 'string' ? { url: f, momento: 'INGRESO' } : f))
    .filter((f) => f.momento === momento)
    .map((f) => f.url);

/**
 * Estados a los que puede pasar una orden. La fuente de verdad es el backend
 * (`transicionesPermitidas` de cada respuesta); el mapa local sólo cubre
 * respuestas viejas que todavía no traen el campo.
 */
export const transicionesDe = (r: Pick<Reparacion, 'estado' | 'transicionesPermitidas'>): EstadoReparacion[] =>
  r.transicionesPermitidas ?? transicionesDesde(r.estado);

/** ¿Se puede editar? El backend lo informa; sin el campo, sólo las órdenes cerradas no se editan. */
export const esEditable = (r: Pick<Reparacion, 'estado' | 'editable'>): boolean =>
  r.editable ?? !ESTADOS_CERRADOS.includes(r.estado);

/** ¿Se puede eliminar? Sólo lo informa el backend (depende de cobros, presupuestos y repuestos). */
export const esEliminable = (r: Pick<Reparacion, 'eliminable'>): boolean => r.eliminable === true;

/**
 * Lo que quedaría pendiente de cobro si se entrega ahora: mano de obra (precio final)
 * más repuestos, menos lo cobrado. Nunca negativo.
 */
export const saldoAlEntregar = (r: Reparacion, precioFinal: number | undefined): number => {
  const manoDeObra = precioFinal ?? r.precioFinal ?? r.precioEstimado ?? 0;
  return Math.max(0, manoDeObra + (r.totalRepuestos ?? 0) - (r.cobrado ?? 0));
};

/**
 * Precio a mostrar de una orden. La API devuelve `total: 0` (no null) cuando no hay precio
 * ni repuestos, así que un 0 sin precio final ni estimado significa "sin precio". Un precio
 * final de 0 es real (garantía o trabajo sin cargo) y se conserva.
 */
export const precioVisible = (
  r: Pick<Reparacion, 'total' | 'precioFinal' | 'precioEstimado'>,
): number | null => {
  if (r.total) return r.total;
  return r.precioFinal ?? r.precioEstimado ?? null;
};
