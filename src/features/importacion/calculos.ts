import { cuantoCambia } from '../../utils/precios';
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

/** Dos columnas "Precio" se distinguen por su letra. */
export const nombresDeColumnas = (columnas: ColumnaExcel[]): Map<number, string> => {
  const nombres = columnas.map(nombreDeColumna);
  return new Map(columnas.map(({ indice }, i) => [
    indice, nombres.filter((nombre) => nombre === nombres[i]).length > 1 ? `${nombres[i]} (columna ${letraDeColumna(indice)})` : nombres[i],
  ]));
};

/** El servidor suma hasta tres. */
export const MAX_SUMADAS = 3;

export const columnasSinUsar = (columnas: ColumnaExcel[], elegidas: ColumnasElegidas, sumadas: number[] = []) => {
  const usadas = new Set<number | null>([...Object.values(elegidas), ...sumadas]);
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

/**
 * "FUNDAS IMPORTADAS" entre los artículos: una fila que trae el nombre y nada más suele ser un título de la lista.
 * Si el archivo solo tiene nombres no hay con qué distinguirla, y son todos artículos.
 */
export const parecenTitulos = (filas: FilaRevisada[], { costo, precio, stock }: ColumnasElegidas): number[] =>
  costo === null && precio === null && stock === null ? [] : filas
    .filter((f) => f.estado === 'NUEVO' && f.costo === null && f.costoUsd === null && f.precio === null && !f.stock)
    .map(({ fila }) => fila);

export const cuantos = (cantidad: number, uno: string, varios: string) => `${cantidad.toLocaleString('es-AR')} ${cantidad === 1 ? uno : varios}`;

/** "Suben 12 precios de venta, en promedio 9 %": se acepta sabiendo cuánto. null si no cambia ninguno. */
export const cambiosDePrecio = (filas: FilaRevisada[]): string | null => {
  const cambios = filas.flatMap(({ precio, precioAntes }) => (precio !== null && precioAntes !== null ? [{ precio, precioAntes }] : []));
  const parte = (elegidos: typeof cambios, uno: string, varios: string) => {
    if (elegidos.length === 0) return null;
    // El promedio es de los porcentajes: el que no tenía precio no tiene con qué compararse.
    const conPrecio = elegidos.filter(({ precioAntes }) => precioAntes > 0);
    const promedio = conPrecio.reduce((total, { precio, precioAntes }) => total + precio / precioAntes, 0) / conPrecio.length;
    const cuanto = conPrecio.length > 0 ? cuantoCambia(1, promedio) : null;
    return `${elegidos.length === 1 ? uno : varios} ${cuantos(elegidos.length, 'precio de venta', 'precios de venta')}${cuanto ? `${elegidos.length === 1 ? '' : ', en promedio'} un ${cuanto}` : ''}`;
  };
  const suben = parte(cambios.filter(({ precio, precioAntes }) => precio > precioAntes), 'Sube', 'Suben');
  const bajan = parte(cambios.filter(({ precio, precioAntes }) => precio < precioAntes), 'Baja', 'Bajan');
  return [suben, bajan].filter(Boolean).join('. ') || null;
};

/** El motivo sin lo que cambia en cada fila ("No entendimos el costo: «consultar»"), del más repetido al menos. */
export const motivosFrecuentes = (filas: FilaRevisada[]): { motivo: string; cantidad: number }[] => {
  const cuenta = new Map<string, number>();
  for (const { motivo } of filas) {
    const corto = (motivo ?? '').split(/[:(.]/)[0].trim();
    if (corto) cuenta.set(corto, (cuenta.get(corto) ?? 0) + 1);
  }
  return [...cuenta].map(([motivo, cantidad]) => ({ motivo, cantidad })).sort((a, b) => b.cantidad - a.cantidad);
};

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
