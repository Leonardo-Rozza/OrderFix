import { cantidadDeDias, DIAS_SEMANA, diaDeSemana, sumarDias } from './fechas';
import type { DiaDeVentas, Medida, ProductoReporte } from './types';

/** Cambio en porcentaje. null cuando no hay con qué comparar: desde cero (o desde una pérdida) no hay porcentaje. */
export const variacion = (actual: number | null, anterior: number | null): number | null =>
  actual === null || anterior === null || anterior <= 0 ? null : Math.round(((actual - anterior) / anterior) * 100);

export interface PuntoDeVentas {
  desde: string;
  hasta: string;
  unidades: number;
  vendido: number;
}

export type Paso = 'dia' | 'semana' | 'mes';

const MAX_DIAS_SUELTOS = 31;
const MAX_DIAS_POR_SEMANA = 124;

const finDelTramo = (dia: string, paso: Paso): string => {
  if (paso === 'dia') return dia;
  if (paso === 'semana') return sumarDias(dia, 6 - diaDeSemana(dia));
  const [year, month] = dia.split('-').map(Number);
  return `${dia.slice(0, 7)}-${new Date(Date.UTC(year, month, 0)).getUTCDate()}`;
};

/** Completa los días sin ventas y, cuando no entran, los junta por semana o por mes. */
export const agruparDias = (dias: readonly DiaDeVentas[], desde: string, hasta: string): { paso: Paso; puntos: PuntoDeVentas[] } => {
  const total = cantidadDeDias(desde, hasta);
  const paso: Paso = total <= MAX_DIAS_SUELTOS ? 'dia' : total <= MAX_DIAS_POR_SEMANA ? 'semana' : 'mes';
  const puntos: PuntoDeVentas[] = [];
  for (let inicio = desde; inicio <= hasta;) {
    const completo = finDelTramo(inicio, paso);
    const fin = completo > hasta ? hasta : completo;
    puntos.push({ desde: inicio, hasta: fin, unidades: 0, vendido: 0 });
    inicio = sumarDias(fin, 1);
  }
  for (const { fecha, unidades, vendido } of dias) {
    const punto = puntos.find((p) => fecha >= p.desde && fecha <= p.hasta);
    if (!punto) continue;
    punto.unidades += unidades;
    punto.vendido += vendido;
  }
  return { paso, puntos };
};

export interface DiaDeLaSemana {
  nombre: string;
  unidades: number;
  vendido: number;
}

const DIAS_PARA_COMPARAR = 14;

/** Promedio de cada día de la semana. Con menos de dos semanas sería un solo dato: devuelve null. */
export const porDiaDeSemana = (dias: readonly DiaDeVentas[], desde: string, hasta: string): DiaDeLaSemana[] | null => {
  const total = cantidadDeDias(desde, hasta);
  if (total < DIAS_PARA_COMPARAR) return null;
  const primero = diaDeSemana(desde);
  return DIAS_SEMANA.map((nombre, indice) => {
    const veces = Math.floor((total - 1 - ((indice - primero + 7) % 7)) / 7) + 1;
    const suyos = dias.filter(({ fecha }) => diaDeSemana(fecha) === indice);
    return {
      nombre,
      unidades: suyos.reduce((suma, d) => suma + d.unidades, 0) / veces,
      vendido: suyos.reduce((suma, d) => suma + d.vendido, 0) / veces,
    };
  });
};

export const mejorDia = (dias: readonly DiaDeVentas[]): DiaDeVentas | null =>
  dias.reduce<DiaDeVentas | null>((mejor, dia) => (
    mejor === null || dia.vendido > mejor.vendido || (dia.vendido === mejor.vendido && dia.unidades > mejor.unidades) ? dia : mejor
  ), null);

export interface CategoriaVendida {
  nombre: string;
  tipo: 'categoria' | 'sin' | 'sueltos';
  unidades: number;
  vendido: number;
}

export const porCategoria = (productos: readonly ProductoReporte[], medida: Medida): CategoriaVendida[] => {
  const filas = new Map<string, CategoriaVendida>();
  for (const { articuloId, categoria, unidades, vendido } of productos) {
    if (unidades === 0) continue;
    const tipo = articuloId === null ? 'sueltos' : categoria === null ? 'sin' : 'categoria';
    const nombre = tipo === 'sueltos' ? 'Artículos sueltos' : categoria ?? 'Sin categoría';
    const fila = filas.get(`${tipo}:${nombre}`) ?? { nombre, tipo, unidades: 0, vendido: 0 };
    fila.unidades += unidades;
    fila.vendido += vendido;
    filas.set(`${tipo}:${nombre}`, fila);
  }
  return [...filas.values()].sort((a, b) => b[medida] - a[medida] || a.nombre.localeCompare(b.nombre, 'es'));
};

export type OrdenProductos = Medida | 'ganancia' | 'enReparaciones';

/** El ranking por lo elegido. Uno sin ese dato no entra: "0 usados" o "sin costo" no es estar último. */
export const ordenarProductos = (productos: readonly ProductoReporte[], orden: OrdenProductos, masPrimero: boolean): ProductoReporte[] => {
  const sentido = masPrimero ? -1 : 1;
  return productos
    .filter((p) => (orden === 'enReparaciones' ? p.enReparaciones > 0 : p.unidades > 0 && p[orden] !== null))
    .sort((a, b) => ((a[orden] ?? 0) - (b[orden] ?? 0)) * sentido || a.nombre.localeCompare(b.nombre, 'es'));
};

/** Marcas del eje: cero, el medio y un tope redondo. */
export const escala = (maximo: number): number[] => {
  if (maximo <= 1) return [0, 1];
  const potencia = 10 ** Math.floor(Math.log10(maximo));
  // Con números chicos solo topes pares: media unidad vendida no existe.
  const topes = potencia < 10 ? [2, 4, 6, 8, 10] : [1, 2, 3, 4, 5, 6, 8, 10];
  const tope = topes.map((n) => n * potencia).find((n) => n >= maximo) ?? maximo;
  return [0, tope / 2, tope];
};
