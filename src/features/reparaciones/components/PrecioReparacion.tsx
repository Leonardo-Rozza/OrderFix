import type { CSSProperties } from 'react';
import { formatMoney } from '../../../utils/format';
import { precioVisible } from '../reparacion';
import type { Reparacion } from '../types';

interface Props {
  reparacion: Pick<Reparacion, 'total' | 'precioFinal' | 'precioEstimado'>;
  className?: string;
  style?: CSSProperties;
}

/** Precio de una orden; "Sin precio" atenuado cuando todavía no hay ninguno (en vez de "$ 0"). */
export const PrecioReparacion = ({ reparacion, className = '', style }: Props) => {
  const precio = precioVisible(reparacion);
  if (precio === null) return <span className={`${className} text-text-3`}>Sin precio</span>;
  return <span className={className} style={style}>{formatMoney(precio)}</span>;
};
