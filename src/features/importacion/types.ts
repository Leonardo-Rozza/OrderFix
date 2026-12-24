import type { MonedaCosto } from '../../components/CostoConMoneda';

/** Datos que se toman del archivo; todo lo demás se ignora. */
export type CampoExcel = 'nombre' | 'costo' | 'stock' | 'precio' | 'codigo' | 'categoria';

/** Columna de cada dato, contada desde 0; null = no está en el archivo. */
export type ColumnasElegidas = Record<CampoExcel, number | null>;

export interface ColumnaExcel {
  indice: number;
  /** null si esa columna no tiene título. */
  titulo: string | null;
  ejemplos: string[];
}

export interface LecturaExcel {
  hojas: string[];
  hoja: number;
  /** Filas con datos, sin contar los títulos. */
  filas: number;
  columnas: ColumnaExcel[];
  propuesta: ColumnasElegidas & { moneda: MonedaCosto; sumarAlNombre: number[] };
}

export interface OpcionesImportacion extends ColumnasElegidas {
  hoja: number;
  /** Columnas que completan el nombre, en orden: "Módulo" + "Samsung" + "A14". */
  sumarAlNombre: number[];
  /** Moneda del costo; el precio de venta siempre va en pesos. */
  moneda: MonedaCosto;
  cambiarPrecio: boolean;
  /** Filas que la persona dejó afuera, con el número que tienen en Excel. */
  omitir: number[];
}

export type EstadoFila = 'NUEVO' | 'CAMBIA' | 'IGUAL' | 'PROBLEMA';

export interface FilaRevisada {
  fila: number;
  estado: EstadoFila;
  nombre: string | null;
  costo: number | null;
  costoUsd: number | null;
  /** El guardado, solo si cambia. */
  costoAntes: number | null;
  costoUsdAntes: number | null;
  precio: number | null;
  /** El guardado, solo si cambia. */
  precioAntes: number | null;
  precioSugerido: boolean;
  /** Solo en los nuevos: el stock de los que ya existen no se toca. */
  stock: number | null;
  motivo: string | null;
}

export interface ResultadoImportacion {
  nuevos: number;
  cambiados: number;
  iguales: number;
  problemas: number;
  omitidos: number;
}
