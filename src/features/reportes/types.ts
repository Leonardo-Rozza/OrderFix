export interface TotalesVentas {
  ventas: number;
  unidades: number;
  vendido: number;
  /** null cuando nada de lo vendido tenía costo. */
  ganancia: number | null;
  unidadesSinCosto: number;
}

export interface DiaDeVentas {
  fecha: string;
  unidades: number;
  vendido: number;
}

export interface ProductoReporte {
  /** null: un artículo suelto, que no está en el inventario. */
  articuloId: number | null;
  nombre: string;
  categoria: string | null;
  stock: number | null;
  unidades: number;
  vendido: number;
  ganancia: number | null;
  unidadesSinCosto: number;
  /** Usados como repuesto en el período. Van aparte: no son ventas. */
  enReparaciones: number;
}

export interface ReporteProductos {
  desde: string;
  hasta: string;
  totales: TotalesVentas;
  anterior: { desde: string; hasta: string; totales: TotalesVentas };
  usoEnReparacionesDesde: string;
  /** Solo los días con ventas. */
  dias: DiaDeVentas[];
  /** Del más vendido al menos vendido. */
  productos: ProductoReporte[];
}

export interface CompraSugerida {
  articuloId: number;
  nombre: string;
  categoria: string | null;
  stock: number;
  stockMinimo: number;
  /** MINIMO: llegó a su mínimo y todavía no hay ritmo para calcular una fecha. */
  motivo: 'RITMO' | 'MINIMO';
  unidades: number;
  porMes: number | null;
  seAcaba: string | null;
  comprarEl: string;
  cantidad: number | null;
  costo: number | null;
}

export interface ArticuloQuieto {
  articuloId: number;
  nombre: string;
  categoria: string | null;
  stock: number;
  costo: number | null;
}

export interface ReposicionProductos {
  dias: number;
  demora: number;
  cobertura: number;
  comprar: CompraSugerida[];
  masAdelante: number;
  faltanDatos: number;
  costoTotal: number | null;
  sinCosto: number;
  /** Primer día en que se va a poder decir qué no se mueve; null si ya se puede. */
  quietosDesde: string | null;
  quietos: ArticuloQuieto[];
  quietosCantidad: number;
  quietosCosto: number | null;
}

/** Con qué se miden los gráficos. */
export type Medida = 'vendido' | 'unidades';
