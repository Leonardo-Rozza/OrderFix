import * as Sentry from '@sentry/react';
import type { ErrorEvent } from '@sentry/react';
import { isAxiosError, type AxiosError } from 'axios';
import { getSupportCode } from '../api/supportCode';
import { authStore } from '../store/auth.store';
import { decodeToken } from '../utils/jwt';
import { createReportBudget } from './sentryBudget';
import { sanitizeSentryPayload, toSafeSentryError } from './sentrySanitize';

/** Solo lo que hace falta para encontrar una falla: sin visitas, tiempos de carga ni repeticiones de pantalla. */
const INTEGRACIONES = new Set([
  'InboundFilters', 'EventFilters', 'FunctionToString', 'BrowserApiErrors', 'GlobalHandlers', 'LinkedErrors', 'Dedupe', 'HttpContext',
]);
/** Las extensiones del navegador fallan dentro de la página, pero no son nuestras. */
const EXTENSIONES = [/^(?:chrome|moz|safari|safari-web)-extension:/i];

let corteInformado = false;

const versionPublicada = () =>
  document.querySelector<HTMLMetaElement>('meta[name="app-version"]')?.content || 'local';

/** Los campos se eligen: lo que la librería sume en el futuro no viaja sin que alguien lo decida. */
const reducirEvento = (event: ErrorEvent): ErrorEvent => {
  const { request, user, ...resto } = event;
  delete resto.extra;
  const userAgent = request?.headers?.['User-Agent'];
  return sanitizeSentryPayload({
    ...resto,
    ...(request && { request: { url: request.url, ...(userAgent && { headers: { 'User-Agent': userAgent } }) } }),
    ...(user?.id && { user: { id: user.id } }),
  });
};

const tipoDeFalla = (event: ErrorEvent) => JSON.stringify(event.fingerprint
  ?? event.exception?.values?.map(({ type, value }) => [type, value]) ?? event.message);

/** El taller, y nunca el email: alcanza para saber a cuántos afecta y buscarlo en los registros. */
const identificarTaller = (token: string | null) => {
  const taller = decodeToken(token)?.tallerId;
  Sentry.setUser(taller ? { id: `taller-${taller}` } : null);
  Sentry.setTag('workshopId', taller ? String(taller) : undefined);
};

/**
 * Inicializa Sentry SÓLO si hay DSN configurado (VITE_SENTRY_DSN).
 * Sin DSN es un no-op total, así que en dev y en tests no molesta.
 */
export const initSentry = () => {
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (!dsn) return;
  const cupo = createReportBudget();
  corteInformado = false;

  Sentry.init({
    dsn,
    environment: import.meta.env.MODE,
    release: `ordenfix-web@${versionPublicada()}`,
    sendDefaultPii: false,
    denyUrls: EXTENSIONES,
    integrations: (defaults) => [
      ...defaults.filter(({ name }) => INTEGRACIONES.has(name)),
      // Ni clics ni consola: la etiqueta de un botón puede nombrar a un cliente.
      Sentry.breadcrumbsIntegration({ dom: false, console: false }),
    ],
    beforeSend(event, hint) {
      // Los errores HTTP ya pasaron por el interceptor: o se informaron con captureError, o eran esperados.
      if (isAxiosError(hint?.originalException)) return null;
      const evento = reducirEvento(event);
      return cupo(tipoDeFalla(evento)) ? evento : null;
    },
    beforeBreadcrumb: (breadcrumb) => sanitizeSentryPayload(breadcrumb),
  });

  identificarTaller(authStore.getState().token);
  authStore.subscribe(({ token }) => identificarTaller(token));
};

/** El lugar de la API, sin identificadores: el 1042 de /reparaciones/1042/fotos queda como asterisco. */
const rutaDe = (error: AxiosError) => {
  const path = (error.config?.url ?? '').replace(/^https?:\/\/[^/]+/, '').replace(/[?#].*$/, '');
  const partes = path.split('/').filter(Boolean).map((parte) => (/^[a-z][a-z-]{0,30}$/.test(parte) ? parte : '*'));
  return `${(error.config?.method ?? 'get').toUpperCase()} /${partes.join('/')}`;
};

/** El nombre termina en "Error": así la librería reconoce el encabezado y no lee la ruta como una línea del código. */
const nuevoError = (name: `${string}Error`, message: string) => Object.assign(new Error(message), { name });

/** Reporta un error a Sentry (no-op si no está inicializado). Los 4xx son respuestas esperadas. */
export const captureError = (error: unknown) => {
  if (!isAxiosError(error)) {
    Sentry.captureException(toSafeSentryError(error));
    return;
  }
  const status = error.response?.status;
  if (status === undefined) {
    // En un celular la conexión se corta seguido: un aviso por carga alcanza para ver que el servidor no responde.
    if (corteInformado || !navigator.onLine) return;
    corteInformado = true;
    Sentry.captureException(nuevoError('SinRespuestaError', 'Sin respuesta del servidor'), {
      tags: { ruta: rutaDe(error) }, fingerprint: ['http', 'sin-respuesta'],
    });
    return;
  }
  if (status < 500) return;
  const ruta = rutaDe(error);
  const supportCode = getSupportCode(error);
  Sentry.captureException(nuevoError('HttpError', `${status} en ${ruta}`), {
    tags: { status: String(status), ruta, ...(supportCode && { supportCode }) },
    fingerprint: ['http', String(status), ruta],
  });
};
