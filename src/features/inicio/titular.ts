const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const MONTHS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

/** "Domingo 20 de diciembre". */
export const fechaDeHoy = (date: Date) =>
  `${WEEKDAYS[date.getDay()]} ${date.getDate()} de ${MONTHS[date.getMonth()]}`;

interface EstadoDelTaller {
  /** Every repair ever recorded. */
  total: number;
  activas: number;
  atrasadas: number;
  listos: number;
}

export interface Titular {
  principal: string;
  /** The one thing that matters most right now; absent when there is nothing in the workshop. */
  detalle?: { texto: string; urgente: boolean };
}

/** The headline of Inicio: how the workshop is right now, most urgent fact first. */
export const titularDelTaller = ({ total, activas, atrasadas, listos }: EstadoDelTaller): Titular => {
  if (total === 0) return { principal: 'Todavía no entró ningún equipo' };
  if (activas === 0) return { principal: 'No hay equipos en el taller' };
  const principal = `${activas} ${activas === 1 ? 'equipo' : 'equipos'} en el taller`;
  if (atrasadas > 0) {
    return { principal, detalle: { texto: `${atrasadas} ${atrasadas === 1 ? 'atrasado' : 'atrasados'}`, urgente: true } };
  }
  if (listos > 0) return { principal, detalle: { texto: `${listos} para retirar`, urgente: false } };
  return { principal, detalle: { texto: 'Todo al día', urgente: false } };
};
