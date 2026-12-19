export type ExportPeriod = 'MES_ACTUAL' | 'MES_ANTERIOR' | 'TODO';

const TIME_ZONE = 'America/Argentina/Buenos_Aires';
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
  'septiembre', 'octubre', 'noviembre', 'diciembre'];

export interface Ymd { year: number; month: number; day: number }

/** Calendar date in Argentine time, independent of the browser's time zone. */
export const argentineDate = (now: Date): Ymd => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now);
  const read = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return { year: read('year'), month: read('month'), day: read('day') };
};

const previousMonth = ({ year, month }: Ymd) => month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
const monthText = ({ year, month }: { year: number; month: number }) => `${MONTHS[month - 1]} ${year}`;
const monthKey = ({ year, month }: { year: number; month: number }) => `${year}-${String(month).padStart(2, '0')}`;
const pad = (value: number) => String(value).padStart(2, '0');

export const exportPeriodOptions = (now = new Date()): { value: ExportPeriod; label: string }[] => {
  const today = argentineDate(now);
  return [
    { value: 'MES_ACTUAL', label: `Este mes (${monthText(today)})` },
    { value: 'MES_ANTERIOR', label: `Mes anterior (${monthText(previousMonth(today))})` },
    { value: 'TODO', label: 'Todo el historial' },
  ];
};

/** Short wording for titles: the month, or "todo el historial". */
export const exportPeriodLabel = (period: ExportPeriod, now = new Date()): string => {
  const today = argentineDate(now);
  if (period === 'MES_ACTUAL') return monthText(today);
  if (period === 'MES_ANTERIOR') return monthText(previousMonth(today));
  return 'todo el historial';
};

/** Same naming as the backend, used only when Content-Disposition is missing. */
export const fallbackExcelFilename = (period: ExportPeriod, now = new Date()): string => {
  const today = argentineDate(now);
  if (period === 'MES_ACTUAL') return `ordenfix-export-${monthKey(today)}.xlsx`;
  if (period === 'MES_ANTERIOR') return `ordenfix-export-${monthKey(previousMonth(today))}.xlsx`;
  return `ordenfix-export-historial-${monthKey(today)}-${pad(today.day)}.xlsx`;
};
