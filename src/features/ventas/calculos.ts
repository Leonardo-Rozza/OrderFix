/** Topes del backend (`VentaRequest`). */
export const MAX_LINEAS = 50;
export const MAX_CANTIDAD = 1000;
export const NOMBRE_MAX = 120;
export const REFERENCIA_MAX = 120;
export const MOTIVO_MAX = 200;

/** Más vuelto que esto es un cero de más o un código escaneado en el campo equivocado. */
export const VUELTO_MAXIMO = 100_000;

/** Se suma en centavos para que 0,1 + 0,2 no deje restos. */
export const subtotalDe = ({ cantidad, precio }: { cantidad: number; precio: number | '' }): number =>
  (Math.round((precio || 0) * 100) * cantidad) / 100;

export const totalDe = (lineas: readonly { cantidad: number; precio: number | '' }[]): number =>
  Math.round(lineas.reduce((suma, linea) => suma + subtotalDe(linea) * 100, 0)) / 100;

const BILLETES = [1_000, 2_000, 5_000, 10_000, 20_000];

/** Con cuánto es probable que paguen: el total llevado para arriba a cada billete. */
export const pagosProbables = (total: number): number[] =>
  [...new Set(BILLETES.map((billete) => Math.ceil(total / billete) * billete))]
    .filter((pago) => pago > total)
    .sort((a, b) => a - b)
    .slice(0, 4);

/** "2 Funda, Cable USB": qué se llevaron, en una línea. */
export const resumenDeItems = (items: readonly { nombre: string; cantidad: number }[]): string =>
  items.map(({ nombre, cantidad }) => (cantidad === 1 ? nombre : `${cantidad} ${nombre}`)).join(', ');
