import { formatMoney } from '../../utils/format';
import type { Medida } from './types';

export const contar = (cantidad: number, uno: string, varios: string): string => `${cantidad} ${cantidad === 1 ? uno : varios}`;
/** "14:32", de una fecha con hora que ya viene en hora de Argentina. */
export const horaDe = (fechaHora: string): string => fechaHora.slice(11, 16);
export const enUnidades = (cantidad: number): string => contar(cantidad, 'unidad', 'unidades');

/** Para una estimación: "unas 8 unidades". */
export const unasUnidades = (cantidad: number): string => (cantidad === 1 ? 'una unidad' : `unas ${enUnidades(cantidad)}`);

const decimal = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 });

export const formatDecimal = (valor: number): string => decimal.format(valor);
export const formatMedida = (valor: number, medida: Medida): string => (medida === 'vendido' ? formatMoney(valor) : enUnidades(valor));
/** Para el eje, donde no entra el importe completo: "$ 50 mil". */
export const formatEje = (valor: number, medida: Medida): string => {
  if (medida === 'unidades') return decimal.format(valor);
  if (valor >= 1_000_000) return `$ ${decimal.format(valor / 1_000_000)} M`;
  return valor >= 1000 ? `$ ${decimal.format(valor / 1000)} mil` : `$ ${decimal.format(valor)}`;
};
