import { formatMoney } from '../../utils/format';
import type { Medida } from './types';

export const contar = (cantidad: number, uno: string, varios: string): string => `${cantidad} ${cantidad === 1 ? uno : varios}`;
export const enUnidades = (cantidad: number): string => contar(cantidad, 'unidad', 'unidades');

const decimal = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 });
const corto = new Intl.NumberFormat('es-AR', { notation: 'compact', maximumFractionDigits: 1 });

export const formatDecimal = (valor: number): string => decimal.format(valor);
export const formatMedida = (valor: number, medida: Medida): string => (medida === 'vendido' ? formatMoney(valor) : enUnidades(valor));
/** Para el eje, donde no entra el importe completo: "$ 50 mil". */
export const formatEje = (valor: number, medida: Medida): string => (medida === 'vendido' ? `$ ${corto.format(valor)}` : decimal.format(valor));
