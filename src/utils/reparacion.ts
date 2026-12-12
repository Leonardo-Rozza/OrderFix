import { ESTADOS_CERRADOS, transicionesDesde } from '../config/estados';
import type { EstadoReparacion, Foto, MomentoFoto, Reparacion, ReparacionCreate } from '../types';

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
 * Cuerpo de un PUT que conserva la orden tal como está y cambia sólo lo indicado.
 * Se usa para entregar con precio final cuando el backend todavía no lo tiene cargado:
 * PATCH /estado no acepta precio. No manda técnico ni credenciales, que así se conservan.
 */
export const actualizacionDesde = (r: Reparacion, cambios: Partial<ReparacionCreate>): ReparacionCreate => {
  const cuenta = r.tieneCuentaVinculada ?? 'NINGUNA';
  return {
    equipoId: r.equipoId,
    descripcionProblema: r.descripcionProblema,
    estado: r.estado,
    precioEstimado: r.precioEstimado ?? undefined,
    precioFinal: r.precioFinal ?? undefined,
    fechaIngreso: r.fechaIngreso ?? undefined,
    fechaEstimadaEntrega: r.fechaEstimadaEntrega ?? undefined,
    accesorios: r.accesorios ?? undefined,
    condicionesIngreso: r.condicionesIngreso ?? undefined,
    observaciones: r.observaciones ?? undefined,
    mojado: r.mojado ?? false,
    trabajoEnPlaca: r.trabajoEnPlaca ?? false,
    noTesteableAlIngreso: r.noTesteableAlIngreso ?? false,
    tieneBloqueoPantalla: r.tieneBloqueoPantalla ?? false,
    tieneCuentaVinculada: cuenta,
    clienteConoceCredenciales: cuenta !== 'NINGUNA' && r.clienteConoceCredenciales === true,
    garantiaDias: r.garantiaDias ?? undefined,
    garantiaCondiciones: r.garantiaCondiciones ?? undefined,
    ...cambios,
  };
};
