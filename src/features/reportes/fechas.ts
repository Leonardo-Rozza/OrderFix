import { nombreMes } from '../ganancias/mes';

/** Días de calendario como texto `YYYY-MM-DD`: se cuentan en UTC para que ningún huso los corra. */
const aFecha = (iso: string) => new Date(`${iso}T00:00:00Z`);

export const sumarDias = (iso: string, dias: number): string => {
  const fecha = aFecha(iso);
  fecha.setUTCDate(fecha.getUTCDate() + dias);
  return fecha.toISOString().slice(0, 10);
};

/** Cuántos días hay, contando los dos extremos. */
export const cantidadDeDias = (desde: string, hasta: string): number =>
  Math.round((aFecha(hasta).getTime() - aFecha(desde).getTime()) / 86_400_000) + 1;

export const DIAS_SEMANA = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'] as const;

/** 0 es lunes. */
export const diaDeSemana = (iso: string): number => (aFecha(iso).getUTCDay() + 6) % 7;

const numero = (iso: string) => Number(iso.slice(8, 10));
const mes = (iso: string) => nombreMes(iso.slice(0, 7));

/** "5 de enero" */
export const diaYMes = (iso: string): string => `${numero(iso)} de ${mes(iso)}`;

/** "viernes 18 de diciembre" */
export const diaCompleto = (iso: string): string => `${DIAS_SEMANA[diaDeSemana(iso)].toLowerCase()} ${diaYMes(iso)}`;

/** "del 1 al 24 de diciembre de 2026", sin repetir lo que coincide. `anioSabido`: el que ya se dijo al lado. */
export const periodoEnPalabras = (desde: string, hasta: string, anioSabido?: string): string => {
  const anio = (iso: string) => iso.slice(0, 4);
  const cierre = anio(desde) === anio(hasta) && anio(hasta) === anioSabido ? '' : ` de ${anio(hasta)}`;
  if (desde === hasta) return `el ${diaYMes(desde)}${cierre}`;
  const inicio = desde.slice(0, 7) === hasta.slice(0, 7) ? String(numero(desde))
    : anio(desde) === anio(hasta) ? diaYMes(desde)
      : `${diaYMes(desde)} de ${anio(desde)}`;
  return `del ${inicio} al ${diaYMes(hasta)}${cierre}`;
};

export const conMayuscula = (texto: string): string => `${texto.charAt(0).toUpperCase()}${texto.slice(1)}`;
