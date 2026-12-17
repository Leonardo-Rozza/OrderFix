import { isSubscriptionSessionCurrent, type SubscriptionSession } from './subscriptionSession';
import { chargeAccount, type ChargeSession } from '../utils/pendingCharge';
import axios, { AxiosError, AxiosHeaders } from 'axios';
import type { InternalAxiosRequestConfig } from 'axios';
import { authStore, isChargeSessionCurrent } from '../store/auth.store';
import { sessionKey } from '../utils/jwt';
import { getErrorMessage, showError } from '../utils/toast';
import { captureError } from '../lib/sentry';
import { releaseUnsavedChangesGuards } from '../lib/unsavedChangesLifecycle';
import { resolveApiBaseUrl } from '../config/apiBaseUrl';
import { setLoginNotice } from '../store/loginNotice';

declare module 'axios' {
  interface AxiosRequestConfig {
    subscriptionSession?: SubscriptionSession;
    /** Prevent a late recoverable charge from affecting a replacement session. */
    chargeSession?: ChargeSession;
    /** Opt-in repair email scope; rejects stale dispatch and response side effects. */
    repairEmailSession?: ChargeSession;
    /** La superficie que hace el GET muestra su propio error y acción de reintento. */
    errorMode?: 'inline';
    /** Marca un reintento tras renovarse el token mientras la request estaba en vuelo. */
    sessionRetried?: boolean;
    /** Las consultas de Cuenta comprueban el 403 sin depender de la suscripción. */
    sessionValidation?: 'profile' | 'closure';
  }
}

const API_BASE_URL = resolveApiBaseUrl({
  VITE_API_BASE_URL: import.meta.env.VITE_API_BASE_URL,
  VITE_API_URL: import.meta.env.VITE_API_URL,
}, {
  development: import.meta.env.DEV,
});

/** Evento global para los 402 de plan (límite, función PRO, usuarios, suscripción). El modal del plan lo escucha. */
export const LIMITE_PLAN_EVENT = 'ofx:limite-plan';
export const EMAIL_VERIFICATION_REQUIRED_EVENT = 'ofx:email-verification-required';

export const isEmailVerificationRequired = (error: unknown) =>
  axios.isAxiosError(error) && error.response?.status === 403 &&
  error.response.data?.code === 'EMAIL_NO_VERIFICADO';

/** True si el header Authorization enviado pertenece a la sesión actual (aunque el token se haya renovado). */
const sentBySession = (sent: unknown) => {
  const current = sessionKey(authStore.getState().token);
  return !!current && typeof sent === 'string' && sent.startsWith('Bearer ')
    && sessionKey(sent.slice('Bearer '.length)) === current;
};

const notifyEmailVerificationRequired = (token: string) => {
  const sessionId = sessionKey(token);
  if (sessionId && sessionKey(authStore.getState().token) === sessionId) {
    window.dispatchEvent(new CustomEvent(EMAIL_VERIFICATION_REQUIRED_EVENT, { detail: { sessionId } }));
  }
};

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

/**
 * Cliente para endpoints públicos (sin token ni interceptores): por ejemplo el
 * seguimiento público que abren los clientes del taller sin estar logueados.
 */
export const publicClient = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

// Cliente aislado para comprobar la vigencia de una sesión después de un 403.
// No usa el interceptor de respuesta de apiClient, por lo que no recursa.
const sessionValidationClient = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

/**
 * Cliente aislado para renovar el token (POST /auth/refresh). Sin interceptores:
 * un 401/403 acá no debe cerrar la sesión por su cuenta, lo decide el keeper.
 */
export const refreshClient = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

type SessionValidationResult = 'valida' | 'invalida' | 'indeterminada';

let pendingSessionValidation: {
  token: string;
  resource: '/perfil' | '/suscripcion';
  subscriptionSession?: SubscriptionSession;
  promise: Promise<SessionValidationResult>;
} | null = null;

const isBaseSessionRequest = (url?: string) => {
  if (!url) return false;
  try {
    const pathname = new URL(url, `${API_BASE_URL}/`).pathname.replace(/\/+$/, '');
    return pathname.endsWith('/suscripcion') || pathname.endsWith('/perfil');
  } catch {
    const normalized = url.replace(/\?.*$/, '').replace(/\/+$/, '');
    return normalized.endsWith('/suscripcion') || normalized.endsWith('/perfil');
  }
};

const redirectToLogin = () => {
  if (window.location.pathname !== '/login' && window.location.pathname !== '/register') {
    window.location.href = '/login';
  }
};

const closeInvalidSession = () => {
  // El release es sincrónico: un formulario sucio no debe interceptar ni mostrar
  // beforeunload durante el logout que dispara esta misma respuesta.
  releaseUnsavedChangesGuards();
  authStore.getState().logout();
  redirectToLogin();
};

const validateBaseSession = (token: string | null, resource: '/perfil' | '/suscripcion', subscriptionSession?: SubscriptionSession): Promise<SessionValidationResult> => {
  if (!token) return Promise.resolve('invalida');
  if (pendingSessionValidation && pendingSessionValidation.token === token && pendingSessionValidation.resource === resource
    && pendingSessionValidation.subscriptionSession?.generation === subscriptionSession?.generation) return pendingSessionValidation.promise;

  const promise = sessionValidationClient
    .get(resource, { headers: { Authorization: `Bearer ${token}` }, ...(resource === '/perfil' ? { timeout: 20_000 } : {}) })
    .then<SessionValidationResult>(() => !subscriptionSession || isSubscriptionSessionCurrent(subscriptionSession) ? 'valida' : 'indeterminada')
    .catch((validationError: unknown): SessionValidationResult => {
      if (subscriptionSession && !isSubscriptionSessionCurrent(subscriptionSession)) return 'indeterminada';
      if (isEmailVerificationRequired(validationError)) {
        notifyEmailVerificationRequired(token);
        return 'valida';
      }
      const validationStatus = axios.isAxiosError(validationError)
        ? validationError.response?.status
        : undefined;
      return validationStatus === 401 || validationStatus === 403 ? 'invalida' : 'indeterminada';
    });

  pendingSessionValidation = { token, resource, subscriptionSession, promise };
  void promise.finally(() => {
    if (pendingSessionValidation?.promise === promise) pendingSessionValidation = null;
  });
  return promise;
};

apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const auth = authStore.getState();
    if (config.subscriptionSession && !isSubscriptionSessionCurrent(config.subscriptionSession)) {
      throw new axios.CanceledError('Subscription session changed before dispatch');
    }
    if (config.chargeSession && (!isChargeSessionCurrent(config.chargeSession)
      || !chargeAccount(auth.token, auth.isAuthenticated))) {
      throw new axios.CanceledError('Charge session changed or expired before dispatch');
    }
    if (config.repairEmailSession && (!isChargeSessionCurrent(config.repairEmailSession)
      || !chargeAccount(auth.token, auth.isAuthenticated))) {
      throw new axios.CanceledError('Repair email session changed or expired before dispatch');
    }
    const token = auth.token;
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error: AxiosError) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => {
    if (response.config.subscriptionSession && !isSubscriptionSessionCurrent(response.config.subscriptionSession)) {
      throw new axios.CanceledError('Subscription session changed before response');
    }
    if (response.config.repairEmailSession && !isChargeSessionCurrent(response.config.repairEmailSession)) {
      throw new axios.CanceledError('Repair email session changed before response');
    }
    return response;
  },
  async (error: AxiosError) => {
    if (error.config?.subscriptionSession && !isSubscriptionSessionCurrent(error.config.subscriptionSession)) throw error;
    if (error.config?.chargeSession && !isChargeSessionCurrent(error.config.chargeSession)) throw error;
    if (error.config?.repairEmailSession && !isChargeSessionCurrent(error.config.repairEmailSession)) throw error;
    // Una búsqueda reemplazada o una query sin observadores no es un fallo para
    // el usuario ni para telemetría. React Query igualmente recibe el rechazo y
    // resuelve el estado de concurrencia de esa request.
    if (axios.isCancel(error) || error.code === 'ERR_CANCELED') {
      throw error;
    }

    // Es una sesión vigente con acceso pendiente, no un token revocado. Una
    // respuesta tardía de otra identidad tampoco puede bloquear la sesión nueva.
    if (isEmailVerificationRequired(error)) {
      const token = authStore.getState().token;
      const sent = AxiosHeaders.from(error.config?.headers).get('Authorization');
      if (token && sentBySession(sent)) notifyEmailVerificationRequired(token);
      throw error;
    }

    // Cerrar/restaurar puede revocar la sesión antes de que llegue el ACK.
    // La pantalla compara la sesión y resuelve el resultado incierto sin que
    // una navegación global borre su aviso. Tampoco reporta el error sensible.
    if (error.config?.sessionValidation === 'closure') throw error;

    const accountRead = error.config?.sessionValidation === 'profile';
    if (accountRead) {
      // El interceptor corre antes que el catch de la pantalla. Una respuesta
      // de otra sesión no puede cerrar la identidad nueva ni liberar sus guards.
      const sentAuthorization = AxiosHeaders.from(error.config?.headers).get('Authorization');
      if (!sentBySession(sentAuthorization)) throw error;
    }
    const status = error.response?.status;

    // La request salió con un token que una renovación ya reemplazó (mismo sid):
    // el rechazo corresponde al token viejo, no a la sesión. Se reintenta una vez
    // con el vigente en lugar de cerrar una sesión válida.
    if ((status === 401 || status === 403) && error.config && !error.config.sessionRetried) {
      const sent = AxiosHeaders.from(error.config.headers).get('Authorization');
      const sentToken = typeof sent === 'string' && sent.startsWith('Bearer ') ? sent.slice('Bearer '.length) : null;
      const current = authStore.getState().token;
      if (sentToken && current && sentToken !== current && sessionKey(sentToken) === sessionKey(current)) {
        return apiClient.request({ ...error.config, sessionRetried: true });
      }
    }

    // D2: un taller que volvió al plan gratis solo deja entrar al titular. No es una sesión
    // dudosa que haya que validar: se cierra y el login explica el motivo.
    if (status === 403 && (error.response?.data as { code?: unknown } | undefined)?.code === 'PLAN_FREE_SOLO_TITULAR') {
      const sentAuthorization = AxiosHeaders.from(error.config?.headers).get('Authorization');
      if (!sentBySession(sentAuthorization)) throw error;
      setLoginNotice('plan-free-solo-titular');
      closeInvalidSession();
      throw error;
    }

    if (status === 401) {
      // Token inválido o vencido → cerrar sesión
      closeInvalidSession();
    } else if (status === 402) {
      // Límite, función PRO, usuarios o suscripción no vigente → modal según el código
      const message = getErrorMessage(error, 'Alcanzaste el límite de tu plan.');
      const code = (error.response?.data as { code?: unknown } | undefined)?.code;
      window.dispatchEvent(new CustomEvent(LIMITE_PLAN_EVENT, { detail: { message, code: typeof code === 'string' ? code : undefined } }));
    } else if (status === 403) {
      if (isBaseSessionRequest(error.config?.url)) {
        // Estos recursos aceptan ambos roles: su 403 significa sesión revocada.
        closeInvalidSession();
      } else {
        // En cualquier otro endpoint un 403 puede ser falta de rol o una cuenta
        // desactivada. La consulta base deduplicada permite distinguirlos.
        const token = authStore.getState().token;
        const validation = await validateBaseSession(token, accountRead ? '/perfil' : '/suscripcion', error.config?.subscriptionSession);

        // Si la identidad cambió mientras validábamos, no afectamos la nueva sesión.
        if (sessionKey(authStore.getState().token) === sessionKey(token)
          && (!error.config?.subscriptionSession || isSubscriptionSessionCurrent(error.config.subscriptionSession))
          && (!error.config?.chargeSession || isChargeSessionCurrent(error.config.chargeSession))
          && (!error.config?.repairEmailSession || isChargeSessionCurrent(error.config.repairEmailSession))) {
          if (validation === 'valida') {
            if (!accountRead && !error.config?.repairEmailSession) showError(getErrorMessage(error, 'No tenés permisos para esta acción.'));
          } else if (validation === 'invalida') {
            closeInvalidSession();
          } else {
            if (!accountRead && !error.config?.repairEmailSession) showError('No pudimos verificar tu sesión. Revisá tu conexión e intentá de nuevo.');
          }
        }
      }
    } else {
      // Errores de lectura: avisar por toast (las mutaciones manejan su propio onError)
      const method = error.config?.method?.toLowerCase();
      if (method === 'get' && error.config?.errorMode !== 'inline') {
        showError(getErrorMessage(error, 'No se pudo obtener la información.'));
      }
      // Reportar a Sentry los errores de red/servidor (5xx o sin respuesta).
      if (!error.config?.repairEmailSession) captureError(error);
    }

    throw error;
  }
);

export default apiClient;
