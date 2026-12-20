/** Columnas del inventario: el encabezado y cada fila usan las mismas clases para quedar alineados. */
export const COLUMNAS_ARTICULO = {
  articulo: 'sm:flex-[3]',
  precio: 'sm:flex-[1] sm:min-w-[110px] sm:text-right',
  stock: 'sm:flex-[1] sm:min-w-[90px] sm:text-center',
  acciones: 'sm:w-[212px] sm:shrink-0',
} as const;
