import type { CampoExcel, ColumnaExcel, ColumnasElegidas, EstadoFila, FilaRevisada, ResultadoImportacion } from './types';

export const CAMPOS: { campo: CampoExcel; label: string; ayuda?: string }[] = [
  { campo: 'nombre', label: 'Artículo' },
  { campo: 'costo', label: 'Costo', ayuda: 'Lo que te cuesta a vos. Sin costo no se calcula la ganancia.' },
  { campo: 'precio', label: 'Precio de venta', ayuda: 'Si no está, usamos el sugerido con tu recargo.' },
  { campo: 'stock', label: 'Stock', ayuda: 'Solo para los artículos nuevos.' },
  { campo: 'codigo', label: 'Código', ayuda: 'El tuyo o el de barras. Sirve para reconocer el artículo la próxima vez.' },
  { campo: 'categoria', label: 'Categoría' },
];

export const MAX_BYTES = 1024 * 1024;

/** Lo que se puede decir sin mandar el archivo; null si se puede leer. */
export const problemaDelArchivo = ({ name, size }: Pick<File, 'name' | 'size'>): string | null => {
  if (!/\.xlsx$/i.test(name)) {
    return 'Tiene que ser un Excel .xlsx. Si lo tenés en Google Sheets, usá Archivo > Descargar > Microsoft Excel; si es un .xls viejo, abrilo y guardalo como .xlsx.';
  }
  return size > MAX_BYTES ? 'El archivo pesa más de 1 MB. Sacale las imágenes o dividilo en partes.' : null;
};

/** 0 → A, 26 → AA. */
export const letraDeColumna = (indice: number): string =>
  (indice >= 26 ? letraDeColumna(Math.floor(indice / 26) - 1) : '') + String.fromCharCode(65 + (indice % 26));

export const nombreDeColumna = ({ indice, titulo }: ColumnaExcel) => titulo ?? `Columna ${letraDeColumna(indice)}`;

export const columnasSinUsar = (columnas: ColumnaExcel[], elegidas: ColumnasElegidas) => {
  const usadas = new Set(Object.values(elegidas));
  return columnas.filter(({ indice }) => !usadas.has(indice));
};

/** Por qué todavía no se puede revisar; null si se puede. */
export const faltaParaRevisar = (elegidas: ColumnasElegidas): string | null => {
  if (elegidas.nombre === null) return 'Elegí en qué columna está el artículo.';
  for (const [i, uno] of CAMPOS.entries()) {
    const otro = CAMPOS.slice(i + 1).find(({ campo }) => elegidas[campo] !== null && elegidas[campo] === elegidas[uno.campo]);
    if (otro) return `Elegiste la misma columna para ${uno.label} y ${otro.label}.`;
  }
  return null;
};

export const porEstado = (filas: FilaRevisada[]): Record<EstadoFila, FilaRevisada[]> => {
  const grupos: Record<EstadoFila, FilaRevisada[]> = { NUEVO: [], CAMBIA: [], IGUAL: [], PROBLEMA: [] };
  for (const fila of filas) grupos[fila.estado].push(fila);
  return grupos;
};

export const cuantos = (cantidad: number, uno: string, varios: string) => `${cantidad.toLocaleString('es-AR')} ${cantidad === 1 ? uno : varios}`;

/** "Cargar 280 y actualizar 15": el botón dice lo que va a hacer. */
export const accionDeCarga = (nuevos: number, cambian: number): string => {
  const cargar = nuevos > 0 ? `argar ${cuantos(nuevos, 'artículo', 'artículos')}` : null;
  const actualizar = cambian > 0 ? `ctualizar ${nuevos > 0 ? cambian.toLocaleString('es-AR') : cuantos(cambian, 'artículo', 'artículos')}` : null;
  if (cargar && actualizar) return `C${cargar} y a${actualizar}`;
  if (cargar) return `C${cargar}`;
  return actualizar ? `A${actualizar}` : 'Cargar artículos';
};

/** Lo que pasó, con lo que quedó afuera dicho también. */
export const resumenDeCarga = ({ nuevos, cambiados, iguales, problemas, omitidos }: ResultadoImportacion) => ({
  titulo: [
    nuevos > 0 && `${cuantos(nuevos, 'artículo nuevo', 'artículos nuevos')}`,
    cambiados > 0 && `${cuantos(cambiados, 'actualizado', 'actualizados')}`,
  ].filter(Boolean).join(' y ') || 'No hubo nada para cambiar',
  detalle: [
    iguales > 0 && cuantos(iguales, 'ya estaba igual', 'ya estaban iguales'),
    omitidos > 0 && cuantos(omitidos, 'quedó afuera porque lo sacaste', 'quedaron afuera porque los sacaste'),
    problemas > 0 && cuantos(problemas, 'no se cargó por un problema en su fila', 'no se cargaron por un problema en su fila'),
  ].filter((parte): parte is string => typeof parte === 'string'),
});
