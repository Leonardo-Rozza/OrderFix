const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** Saludo según la hora local: 5-11 día, 12-19 tarde, el resto noche. */
export const greetingFor = (date: Date) => {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return 'Buen día';
  if (hour >= 12 && hour < 20) return 'Buenas tardes';
  return 'Buenas noches';
};

/** Primera palabra del nombre; un token largo (p. ej. prefijo de email) se conserva entero. */
export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? '';

/** Fecha corta es-AR, p. ej. "sábado 13 dic" (la mayúscula la pone el CSS). */
export const dashboardDateLabel = (date: Date) =>
  `${WEEKDAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}`;
