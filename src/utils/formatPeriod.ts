import { parseCalendarDate } from './dateInput';

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const shortDay = (date: Date, withYear: boolean) =>
  `${date.getDate()} ${MESES[date.getMonth()]}${withYear ? ` ${date.getFullYear()}` : ''}`;

/** "4 abr 2026", or an empty string for an unreadable date. */
export const formatDay = (value: string): string => {
  const date = parseCalendarDate(value);
  return date ? shortDay(date, true) : '';
};

/** "1 mar – 4 abr 2026"; the year shows on the first day only when the range crosses a year. */
export const formatPeriod = (desde: string, hasta: string): string => {
  const from = parseCalendarDate(desde);
  const to = parseCalendarDate(hasta);
  if (!from || !to) return '';
  if (desde === hasta) return shortDay(from, true);
  return `${shortDay(from, from.getFullYear() !== to.getFullYear())} – ${shortDay(to, true)}`;
};
