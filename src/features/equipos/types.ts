export type TipoEquipo = 'CELULAR' | 'TABLET' | 'NOTEBOOK' | 'CONSOLA' | 'JOYSTICK' | 'PC_ESCRITORIO' | 'MONITOR' | 'TV' | 'OTRO';

export interface Equipo {
  id: number;
  tipo: TipoEquipo;
  marca: string;
  modelo: string;
  imei: string | null;
  color: string | null;
  descripcion: string | null;
  clienteId: number;
  // Denormalizado por el backend en el listado
  clienteNombre?: string;
  clienteApellido?: string;
  clienteTelefono?: string;
  reparacionesCount?: number;
}

export interface EquipoCreate {
  /** Omitir crea OTRO; en una actualización, omitir conserva el tipo actual. */
  tipo?: TipoEquipo;
  marca: string;
  modelo: string;
  imei?: string;
  color?: string;
  descripcion?: string;
  clienteId: number;
}

export interface EquipoUpdate extends EquipoCreate {
  id: number;
}
