import { whatsappNumber } from './telefono';

/** Formatea un monto en pesos argentinos: sin decimales si es entero (48000 -> "$48.000"), con centavos si los tiene (1234,5 -> "$1.234,50"). */
export const formatMoney = (value: number | null | undefined): string => {
  if (value === null || value === undefined) return '—';
  const conCentavos = Math.round(value * 100) % 100 !== 0;
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: conCentavos ? 2 : 0,
    maximumFractionDigits: conCentavos ? 2 : 0,
  }).format(value);
};

/** Fecha legible: "16 jun 2026". Acepta ISO o YYYY-MM-DD. */
export const formatDate = (value: string | null | undefined): string => {
  if (!value) return '—';
  const date = new Date(value.length <= 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: 'numeric' });
};

/** Fecha y hora legibles para eventos auditables: "16 jun 2026, 14:30". */
export const formatDateTime = (value: string | null | undefined): string => {
  if (!value) return '—';
  const date = new Date(value.length <= 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('es-AR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
};

/** Día y hora cortos para mensajes: "18/12 a las 14:30". Devuelve null si falta o no se puede leer. */
export const formatDayAndTime = (value: string | null | undefined): string | null => {
  if (!value) return null;
  const date = new Date(value.length <= 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return null;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)} a las ${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

/** Iniciales para avatares: ("Pedro","Gomez") -> "PG". */
export const iniciales = (nombre?: string | null, apellido?: string | null): string => {
  const a = nombre?.trim()?.[0] ?? '';
  const b = apellido?.trim()?.[0] ?? '';
  return (a + b).toUpperCase() || '—';
};

/**
 * Arma un link de WhatsApp (wa.me) con mensaje pre-armado.
 * Completa el número para Argentina (ver `whatsappNumber`); si no se puede, usa los dígitos tal cual.
 */
export const whatsappLink = (telefono: string | null | undefined, mensaje: string): string => {
  const num = whatsappNumber(telefono) ?? (telefono ?? '').replace(/\D/g, '');
  return `https://wa.me/${num}?text=${encodeURIComponent(mensaje)}`;
};

const parseDate = (value: string): Date => new Date(value.length <= 10 ? `${value}T00:00:00` : value);

/** Fecha con el mes completo: "11 de diciembre de 2026". Acepta ISO o YYYY-MM-DD. */
export const formatDateLong = (value: string | null | undefined): string => {
  if (!value) return '—';
  const date = parseDate(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('es-AR', { dateStyle: 'long' });
};

/** Fecha larga con hora: "11 de diciembre de 2026, 12:30". */
export const formatDateTimeLong = (value: string | null | undefined): string => {
  if (!value) return '—';
  const date = parseDate(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('es-AR', { dateStyle: 'long', timeStyle: 'short' });
};
