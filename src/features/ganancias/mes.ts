import { argentineDate } from '../../utils/exportPeriod';

/** Primer mes que acepta el backend. */
export const PRIMER_MES = '2020-01';

const NOMBRES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
  'septiembre', 'octubre', 'noviembre', 'diciembre'];

const FORMATO = /^(\d{4})-(0[1-9]|1[0-2])$/;

const pad = (value: number) => String(value).padStart(2, '0');

/** Mes en curso (YYYY-MM) en el calendario argentino, sin depender del huso del navegador. */
export const mesActual = (now = new Date()): string => {
  const { year, month } = argentineDate(now);
  return `${year}-${pad(month)}`;
};

/** Un valor ilegible, futuro o anterior al primer mes soportado vuelve al mes en curso. */
export const normalizarMes = (valor: string | null | undefined, actual: string): string => {
  if (valor == null || !FORMATO.test(valor)) return actual;
  // El formato fijo hace que la comparación de texto sea la cronológica.
  return valor >= PRIMER_MES && valor <= actual ? valor : actual;
};

const partes = (mes: string) => {
  const [year, month] = mes.split('-').map(Number);
  return { year, month };
};

export const mesAnterior = (mes: string): string => {
  const { year, month } = partes(mes);
  return month === 1 ? `${year - 1}-12` : `${year}-${pad(month - 1)}`;
};

export const mesSiguiente = (mes: string): string => {
  const { year, month } = partes(mes);
  return month === 12 ? `${year + 1}-01` : `${year}-${pad(month + 1)}`;
};

/** "noviembre" */
export const nombreMes = (mes: string): string => NOMBRES[partes(mes).month - 1];

/** "Noviembre", para empezar una oración. */
export const nombreMesCapitalizado = (mes: string): string => {
  const nombre = nombreMes(mes);
  return `${nombre[0].toUpperCase()}${nombre.slice(1)}`;
};

/** "Noviembre 2026" */
export const etiquetaMes = (mes: string): string => `${nombreMesCapitalizado(mes)} ${partes(mes).year}`;
