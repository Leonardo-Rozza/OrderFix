import type { MetodoPago } from '../../types';

export interface VentaItem {
  /** null en un artículo suelto: no salió del inventario. */
  articuloId: number | null;
  nombre: string;
  cantidad: number;
  precio: number;
  subtotal: number;
  /** Costo por unidad, solo para administradores; null si no se conoce. */
  costo?: number | null;
}

export interface Venta {
  id: number;
  numero: number;
  /** ISO local, sin zona. */
  fecha: string;
  total: number;
  metodo: MetodoPago;
  referencia: string | null;
  vendedor: string | null;
  estado: 'ACTIVA' | 'ANULADA';
  anuladaAt: string | null;
  anuladaPor: string | null;
  motivoAnulacion: string | null;
  stockDevuelto: boolean;
  /** Si quien consulta la puede anular ahora. */
  puedeAnular: boolean;
  items: VentaItem[];
}

export interface VentaCreate {
  /** Identidad de la cuenta: al reintentar se manda la misma y la venta no se repite. */
  operacionId: string;
  metodo: MetodoPago;
  referencia?: string;
  /** `articuloId` para algo del inventario; `nombre` para un artículo suelto. */
  items: { articuloId?: number; nombre?: string; cantidad: number; precio: number }[];
}

export interface VentaAnulacion {
  motivo: string;
  devolverStock: boolean;
}

/** Sin fechas, el backend responde las de hoy. */
export interface VentasParams {
  desde?: string;
  hasta?: string;
  page: number;
  size: number;
}
