import type { Dispatch, RefObject, SetStateAction } from 'react';
import type { UseFormSetError } from 'react-hook-form';
import { getCamposInvalidos } from '../../api/errors';
import { toLocalDateInputValue } from '../../utils/date';
import { num, type ReparacionFormData } from './schemas';
import type {
  CuentaVinculada,
  EstadoInicialReparacion,
  IngresoRapidoRequest,
  Reparacion,
  ReparacionCreate,
  ReparacionCredenciales,
  ReparacionUpdate,
} from './types';

export const numId = (v: number | undefined): number | undefined =>
  v === undefined || Number.isNaN(v) ? undefined : v;

export const str = (v: string | undefined): string | undefined => (v && v.trim() !== '' ? v : undefined);

export const credencialEditada = (
  value: string | undefined,
  initialValue: string | null | undefined,
): string | undefined => {
  const actual = value?.trim() ?? '';
  // `undefined` significa que este formulario vino de un listado y no conoce el
  // secreto guardado. Vacío debe omitir el campo para conservarlo.
  if (initialValue === undefined) return actual || undefined;
  const inicial = initialValue?.trim() ?? '';
  // Sin cambios: omitir conserva el cifrado que ya tiene el backend.
  if (actual === inicial) return undefined;
  // Vacío intencional: el contrato exige mandar "" para borrarlo.
  return actual;
};

export const conoceCredencialesDeCuenta = (
  cuenta: CuentaVinculada,
  conoceCredenciales: boolean | null | undefined,
): boolean => cuenta !== 'NINGUNA' && conoceCredenciales === true;

/** Valores con los que arranca el formulario antes de abrirse. */
export const VALORES_POR_DEFECTO: Partial<ReparacionFormData> = {
  modo: 'nuevo',
  equipoTipo: 'OTRO',
  estado: 'INGRESADO',
  mojado: false,
  trabajoEnPlaca: false,
  noTesteableAlIngreso: false,
  tieneBloqueoPantalla: false,
  tieneCuentaVinculada: 'NINGUNA',
  clienteConoceCredenciales: false,
  tecnicoId: Number.NaN,
  garantiaDias: Number.NaN,
};

/** Valores de una orden existente; los secretos sólo vienen de la ficha autenticada. */
export const valoresDeEdicion = (
  editing: Reparacion,
  credenciales: ReparacionCredenciales | undefined,
): ReparacionFormData => ({
  modo: 'existente',
  equipoTipo: editing.equipoTipo ?? 'OTRO',
  equipoId: editing.equipoId,
  descripcionProblema: editing.descripcionProblema,
  estado: editing.estado,
  precioEstimado: editing.precioEstimado ?? '',
  precioFinal: editing.precioFinal ?? '',
  fechaIngreso: editing.fechaIngreso ?? '',
  fechaEstimadaEntrega: editing.fechaEstimadaEntrega ?? '',
  patronDesbloqueo: credenciales?.patronDesbloqueo ?? '',
  pinDesbloqueo: credenciales?.pinDesbloqueo ?? '',
  accesorios: editing.accesorios ?? '',
  condicionesIngreso: editing.condicionesIngreso ?? '',
  observaciones: editing.observaciones ?? '',
  tecnicoId: editing.tecnicoId ?? Number.NaN,
  mojado: editing.mojado ?? false,
  trabajoEnPlaca: editing.trabajoEnPlaca ?? false,
  noTesteableAlIngreso: editing.noTesteableAlIngreso ?? false,
  tieneBloqueoPantalla: editing.tieneBloqueoPantalla ?? false,
  tieneCuentaVinculada: editing.tieneCuentaVinculada ?? 'NINGUNA',
  clienteConoceCredenciales: conoceCredencialesDeCuenta(
    editing.tieneCuentaVinculada ?? 'NINGUNA',
    editing.clienteConoceCredenciales,
  ),
  garantiaDias: editing.garantiaDias ?? Number.NaN,
  garantiaCondiciones: editing.garantiaCondiciones ?? '',
});

/** Valores de una orden nueva: flujo rápido por defecto, cargar cliente + equipo en el acto. */
export const valoresDeAlta = (fechaIngreso: string = toLocalDateInputValue()): ReparacionFormData => ({
  modo: 'nuevo',
  equipoTipo: 'OTRO',
  equipoId: undefined,
  clienteNombre: '',
  clienteApellido: '',
  clienteTelefono: '',
  marca: '',
  modelo: '',
  descripcionProblema: '',
  estado: 'INGRESADO',
  precioEstimado: '',
  precioFinal: '',
  fechaIngreso,
  fechaEstimadaEntrega: '',
  patronDesbloqueo: '',
  pinDesbloqueo: '',
  accesorios: '',
  condicionesIngreso: '',
  observaciones: '',
  tecnicoId: Number.NaN,
  mojado: false,
  trabajoEnPlaca: false,
  noTesteableAlIngreso: false,
  tieneBloqueoPantalla: false,
  tieneCuentaVinculada: 'NINGUNA',
  clienteConoceCredenciales: false,
  garantiaDias: Number.NaN,
  garantiaCondiciones: '',
});

export interface ContextoOrden {
  editing: Reparacion | null;
  credenciales?: ReparacionCredenciales;
  /** Resultado de `cambioDeTecnico`: `undefined` omite el campo. */
  tecnicoId: number | null | undefined;
}

/** Sólo un administrador con la lista cargada puede reasignar; sin cambios se omite el campo. */
export const cambioDeTecnico = (
  data: ReparacionFormData,
  editing: Reparacion | null,
  puedeAsignar: boolean,
): number | null | undefined => {
  if (!puedeAsignar) return undefined;
  const seleccionado = numId(data.tecnicoId);
  if (seleccionado === (editing?.tecnicoId ?? undefined)) return undefined;
  return seleccionado ?? null;
};

/** Campos de la orden de trabajo ampliada, comunes a las tres formas de guardar. */
export const ordenTrabajo = (
  data: ReparacionFormData,
  { editing, credenciales, tecnicoId }: ContextoOrden,
  omitirCredenciales = false,
) => ({
  patronDesbloqueo: omitirCredenciales
    ? undefined
    : editing
      ? credencialEditada(data.patronDesbloqueo, credenciales?.patronDesbloqueo)
      : str(data.patronDesbloqueo),
  pinDesbloqueo: omitirCredenciales
    ? undefined
    : editing
      ? credencialEditada(data.pinDesbloqueo, credenciales?.pinDesbloqueo)
      : str(data.pinDesbloqueo),
  accesorios: str(data.accesorios),
  condicionesIngreso: str(data.condicionesIngreso),
  observaciones: str(data.observaciones),
  tecnicoId,
  mojado: data.mojado,
  trabajoEnPlaca: data.trabajoEnPlaca,
  noTesteableAlIngreso: data.noTesteableAlIngreso,
  tieneBloqueoPantalla: data.tieneBloqueoPantalla,
  tieneCuentaVinculada: data.tieneCuentaVinculada,
  clienteConoceCredenciales: conoceCredencialesDeCuenta(
    data.tieneCuentaVinculada,
    data.clienteConoceCredenciales,
  ),
  garantiaDias: num(data.garantiaDias),
  garantiaCondiciones: str(data.garantiaCondiciones),
});

type OrdenTrabajo = ReturnType<typeof ordenTrabajo>;

export const payloadDeEdicion = (
  data: ReparacionFormData,
  editing: Reparacion,
  orden: OrdenTrabajo,
): ReparacionUpdate => ({
  id: editing.id,
  equipoId: editing.equipoId,
  descripcionProblema: data.descripcionProblema,
  estado: data.estado,
  precioEstimado: num(data.precioEstimado),
  precioFinal: num(data.precioFinal),
  fechaIngreso: str(data.fechaIngreso),
  fechaEstimadaEntrega: str(data.fechaEstimadaEntrega),
  ...orden,
});

/** Cliente + equipo nuevos: un solo request crea todo con los detalles de la orden. */
export const payloadDeIngresoRapido = (
  data: ReparacionFormData,
  orden: OrdenTrabajo,
): IngresoRapidoRequest => ({
  clienteNombre: data.clienteNombre!.trim(),
  clienteApellido: str(data.clienteApellido),
  clienteTelefono: data.clienteTelefono!.trim(),
  equipoMarca: data.marca!.trim(),
  equipoModelo: data.modelo!.trim(),
  equipoTipo: data.equipoTipo,
  descripcionProblema: data.descripcionProblema,
  precioEstimado: num(data.precioEstimado),
  estado: data.estado as EstadoInicialReparacion,
  precioFinal: num(data.precioFinal),
  fechaIngreso: str(data.fechaIngreso),
  fechaEstimadaEntrega: str(data.fechaEstimadaEntrega),
  ...orden,
});

/** Equipo existente: alta normal con todos los campos. */
export const payloadDeAlta = (data: ReparacionFormData, orden: OrdenTrabajo): ReparacionCreate => ({
  equipoId: data.equipoId as number,
  descripcionProblema: data.descripcionProblema,
  estado: data.estado,
  precioEstimado: num(data.precioEstimado),
  precioFinal: num(data.precioFinal),
  fechaIngreso: str(data.fechaIngreso),
  fechaEstimadaEntrega: str(data.fechaEstimadaEntrega),
  ...orden,
});

/** El backend nombra distinto algunos campos del ingreso rápido. */
const CAMPO_DEL_SERVIDOR: Record<string, string> = { equipoMarca: 'marca', equipoModelo: 'modelo' };
/** Campos del request que el formulario muestra con su propio mensaje (el resto va al aviso general). */
const CAMPOS_DEL_FORMULARIO = new Set([
  'clienteNombre', 'clienteApellido', 'clienteTelefono', 'equipoTipo', 'marca', 'modelo', 'equipoId',
  'descripcionProblema', 'estado', 'precioEstimado', 'precioFinal', 'fechaIngreso', 'fechaEstimadaEntrega',
  'patronDesbloqueo', 'pinDesbloqueo', 'accesorios', 'condicionesIngreso', 'observaciones', 'tecnicoId',
  'garantiaDias', 'garantiaCondiciones',
]);
/** Campos que viven dentro del bloque plegable "Detalles de ingreso". */
export const CAMPOS_EN_DETALLES = new Set([
  'patronDesbloqueo', 'pinDesbloqueo', 'accesorios', 'condicionesIngreso', 'observaciones', 'garantiaDias',
  'tecnicoId', 'garantiaCondiciones',
]);

/** Un 400 de validación del backend marca cada campo con su mensaje y lleva el foco al primero. */
export const marcarCamposDelServidor = (
  error: unknown,
  setError: UseFormSetError<ReparacionFormData>,
  detallesRef: RefObject<HTMLDetailsElement | null>,
  setErrorGeneral: Dispatch<SetStateAction<string | null>>,
) => {
  const campos = Object.entries(getCamposInvalidos(error));
  let primero: string | undefined;
  const sinMarcar: string[] = [];
  for (const [campo, message] of campos) {
    const nombre = CAMPO_DEL_SERVIDOR[campo] ?? campo;
    // Sólo se marca un campo que esta pantalla muestra en este modo; si no, el mensaje va al aviso general.
    if (!CAMPOS_DEL_FORMULARIO.has(nombre) || !document.getElementById(nombre)) {
      sinMarcar.push(message);
      continue;
    }
    setError(nombre as keyof ReparacionFormData, { type: 'server', message });
    primero ??= nombre;
    if (CAMPOS_EN_DETALLES.has(nombre) && detallesRef.current) detallesRef.current.open = true;
  }
  setErrorGeneral(sinMarcar.length ? sinMarcar.join(' ') : null);
  if (primero) {
    const id = primero;
    window.requestAnimationFrame(() => document.getElementById(id)?.focus());
  }
};
