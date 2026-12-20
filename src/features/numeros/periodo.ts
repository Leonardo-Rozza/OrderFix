import { isIsoDate, setCanonicalSearchParam, type SearchParamsNormalizer } from '../../lib/urlSearchParams';
import { argentineDate } from '../../utils/exportPeriod';
import { normalizarMes } from '../ganancias/mes';

/** A whole month (`YYYY-MM`) or, when `rango` is set, a range of days that takes precedence over it. */
export interface PeriodoNumeros {
  mes: string;
  rango?: { desde: string; hasta: string };
}

const pad = (value: number) => String(value).padStart(2, '0');

/** Today (`YYYY-MM-DD`) in the Argentine calendar, whatever the browser's time zone. */
export const hoyIso = (now = new Date()): string => {
  const { year, month, day } = argentineDate(now);
  return `${year}-${pad(month)}-${pad(day)}`;
};

/** Last day (`YYYY-MM-DD`) of a `YYYY-MM` month. */
export const ultimoDiaDelMes = (mes: string): string => {
  const [year, month] = mes.split('-').map(Number);
  return `${mes}-${pad(new Date(Date.UTC(year, month, 0)).getUTCDate())}`;
};

/**
 * The period lives in the URL as `?mes=` or `?desde=&hasta=`, shared by both tabs.
 * A complete range wins over the month; the current month is the default and is not written.
 * Limits (future, length, order) are the backend's to validate and explain.
 */
export const normalizarPeriodo = (actual: string): SearchParamsNormalizer => (params) => {
  const desde = params.getAll('desde')[0];
  const hasta = params.getAll('hasta')[0];
  if (desde !== undefined && hasta !== undefined && isIsoDate(desde) && isIsoDate(hasta)) {
    params.set('desde', desde);
    params.set('hasta', hasta);
    params.delete('mes');
    return;
  }
  params.delete('desde');
  params.delete('hasta');
  setCanonicalSearchParam(params, 'mes', normalizarMes(params.getAll('mes')[0], actual), actual);
};

/**
 * Cobros asks the API for days, not months. The cash register does not accept days that have not
 * arrived yet, so the month in progress ends today.
 */
export const rangoDeCobros = ({ mes, rango }: PeriodoNumeros, hoy: string): { desde: string; hasta: string } => {
  if (rango) return rango;
  const ultimo = ultimoDiaDelMes(mes);
  return { desde: `${mes}-01`, hasta: ultimo > hoy ? hoy : ultimo };
};
