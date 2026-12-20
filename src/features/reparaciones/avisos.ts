import { formatDayAndTime } from '../../utils/format';
import type { Aviso, CanalAviso, MotivoAviso } from './types';

const ZONA = 'America/Argentina/Buenos_Aires';
const DAY_MS = 86_400_000;

/** Calendar date (YYYY-MM-DD) of an instant in Argentine time, whatever the device clock says. */
const fechaEnArgentina = (instante: Date): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit' }).format(instante);

const diaUtc = (fecha: string): number => {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  return Date.UTC(anio, mes - 1, dia);
};

/**
 * Whole calendar days between a local Argentine date-time (no offset) and today in Argentine time.
 * `null` when the value is missing or unreadable; never negative.
 */
export const diasDesde = (valor: string | null | undefined, ahora: Date = new Date()): number | null => {
  const dia = valor?.slice(0, 10);
  if (!dia || !/^\d{4}-\d{2}-\d{2}$/.test(dia)) return null;
  return Math.max(0, Math.round((diaUtc(fechaEnArgentina(ahora)) - diaUtc(dia)) / DAY_MS));
};

const haceDias = (dias: number): string => `hace ${dias} ${dias === 1 ? 'día' : 'días'}`;

/** How long the customer has been waiting for a notice: "Desde hoy", "Desde hace 3 días". */
export const esperaLabel = (desde: string, ahora: Date = new Date()): string => {
  const dias = diasDesde(desde, ahora);
  if (dias === null || dias === 0) return 'Desde hoy';
  if (dias === 1) return 'Desde ayer';
  return `Desde ${haceDias(dias)}`;
};

/** Why the customer is on the list, in plain words. */
export const motivoLabel = (motivo: MotivoAviso, ultimoAviso: string | null, ahora: Date = new Date()): string => {
  if (motivo === 'SIN_AVISAR') return 'Todavía no le avisaste';
  const dias = diasDesde(ultimoAviso, ahora);
  if (dias === null) return 'Le avisaste hace tiempo y no lo retiró';
  if (dias === 0) return 'Le avisaste hoy y no lo retiró';
  return `Le avisaste ${haceDias(dias)} y no lo retiró`;
};

/** A notice recorded by hand does not say how the customer was told. */
const CANAL_LABEL: Record<CanalAviso, string> = {
  WHATSAPP: ' por WhatsApp',
  MANUAL: '',
  EMAIL: ' por email',
};

/** "Avisado por WhatsApp el 19/12 a las 14:30 · Juan Pérez" (the author only when known). */
export const avisoLabel = (aviso: Pick<Aviso, 'canal' | 'fecha' | 'usuario'>): string => {
  const cuando = formatDayAndTime(aviso.fecha);
  const base = `Avisado${CANAL_LABEL[aviso.canal]}${cuando ? ` el ${cuando}` : ''}`;
  return aviso.usuario ? `${base} · ${aviso.usuario}` : base;
};

export const pendientesLabel = (cantidad: number): string =>
  `${cantidad} ${cantidad === 1 ? 'cliente' : 'clientes'} por avisar`;
