import { formatMoney } from '../../utils/format';

/** Se resta en centavos: con decimales, 0,3 − 0,1 no da 0,2. */
export const restar = (a: number, b: number): number => (Math.round(a * 100) - Math.round(b * 100)) / 100;

/** El resultado de un conteo en palabras, con un color que solo acompaña. */
export const resultado = (diferencia: number): { texto: string; tono: string } => {
  if (diferencia === 0) return { texto: 'Coincide', tono: 'text-success' };
  return diferencia < 0
    ? { texto: `Faltan ${formatMoney(-diferencia)}`, tono: 'text-danger-fg' }
    : { texto: `Sobran ${formatMoney(diferencia)}`, tono: 'text-warning' };
};
