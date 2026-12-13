export interface Cliente {
  id: number;
  nombre: string;
  apellido: string;
  telefono: string;
  email: string | null;
  direccion: string | null;
  // Agregados denormalizados por el backend en el listado
  equiposCount?: number;
  reparacionesCount?: number;
  ultimaVisita?: string | null;
}

export interface ClienteCreate {
  nombre: string;
  apellido: string;
  telefono: string;
  email?: string;
  direccion?: string;
}

export interface ClienteUpdate extends ClienteCreate {
  id: number;
}
