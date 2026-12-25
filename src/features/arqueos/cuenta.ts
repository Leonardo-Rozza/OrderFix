import { formatMoney } from '../../utils/format';

/** Se resta en centavos: con decimales, 0,3 − 0,1 no da 0,2. */
export const restar = (a: number, b: number): number => (Math.round(a * 100) - Math.round(b * 100)) / 100;

const enMinuscula = (texto: string) => texto.charAt(0).toLowerCase() + texto.slice(1);

/** Cómo queda la suma con los cierres anteriores: el efectivo que vuelve sobra hoy y compensa lo que faltó antes. */
export const conLoAnterior = (diferencia: number, acumulada: number): string | null => {
  if (acumulada === 0) return null;
  const total = restar(diferencia, -acumulada);
  return total === 0
    ? `Compensa lo que ${acumulada < 0 ? 'faltaba' : 'sobraba'} de los cierres anteriores.`
    : `Sumando los cierres anteriores, ${enMinuscula(resultado(total).texto)}.`;
};

/** El resultado de un conteo en palabras, con un color que solo acompaña. */
export const resultado = (diferencia: number): { texto: string; tono: string } => {
  if (diferencia === 0) return { texto: 'Coincide', tono: 'text-success' };
  return diferencia < 0
    ? { texto: `Faltan ${formatMoney(-diferencia)}`, tono: 'text-danger-fg' }
    : { texto: `Sobran ${formatMoney(diferencia)}`, tono: 'text-warning' };
};
