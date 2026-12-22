import type { Suscripcion } from '../types';

/** Date display and scheduling only; this never determines access. */
const parseInstant = (value: string | null | undefined): number | null => {
  if (typeof value !== 'string') return null;
  const parts = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (!parts) return null;
  const [, year, month, day, hour, minute, second] = parts.map(Number);
  if (month < 1 || month > 12 || day < 1
    || day > new Date(Date.UTC(year, month, 0)).getUTCDate()
    || hour > 23 || minute > 59 || second > 59) return null;
  const instant = Date.parse(value);
  return Number.isFinite(instant) ? instant : null;
};

export const paidAccessDeadline = (subscription: Suscripcion): number | null => parseInstant(subscription.accesoProHasta);

/** When to ask the server again: the end of the margin while there is one, else the paid date. */
export const accessCheckDeadline = (subscription: Suscripcion): number | null =>
  parseInstant(subscription.margenHasta) ?? paidAccessDeadline(subscription);

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** "2026-12-24" -> "24/12/2026". Calendar dates are never routed through Date, so the day cannot shift. */
export const formatCalendarDate = (value: string | null | undefined): string | null => {
  const parts = value ? DATE_ONLY.exec(value) : null;
  return parts ? `${parts[3]}/${parts[2]}/${parts[1]}` : null;
};

/** "2026-12-24" -> "24/12". */
export const formatCalendarDay = (value: string | null | undefined): string | null => {
  const full = formatCalendarDate(value);
  return full ? full.slice(0, 5) : null;
};

const dayLabel = (instant: number | null): string | null => instant === null ? null : new Intl.DateTimeFormat('es-AR', {
  day: '2-digit', month: '2-digit', year: 'numeric',
}).format(instant);

/** Paid-through day in the viewer's local calendar: dd/mm/aaaa, no time and no zone suffix. */
export const paidAccessLabel = (subscription: Suscripcion): string | null => dayLabel(paidAccessDeadline(subscription));

/** Last day PRO lasts while the renewal charge is pending or rejected. */
export const marginLabel = (subscription: Suscripcion): string | null => dayLabel(parseInstant(subscription.margenHasta));

/** Cancelling stops the renewal only: the paid period stays. Once it is over, only the margin is left and it ends too. */
export const cancellationMessage = (subscription: Suscripcion): string => {
  const expiry = paidAccessLabel(subscription);
  const deadline = paidAccessDeadline(subscription);
  if (marginLabel(subscription) && deadline !== null && deadline <= Date.now()) {
    return `El período que pagaste terminó el ${expiry}. Si cancelás la renovación, el taller pasa al plan gratis ahora. No se te vuelve a cobrar. ¿Querés continuar?`;
  }
  return subscription.plan === 'PRO' && expiry
    ? `Vas a cancelar la renovación. Seguís con PRO hasta el ${expiry} y después pasás al plan gratis. No se te vuelve a cobrar. ¿Querés continuar?`
    : 'Vas a cancelar la renovación. Seguís con PRO hasta el final del período que ya pagaste y después pasás al plan gratis. No se te vuelve a cobrar. ¿Querés continuar?';
};
