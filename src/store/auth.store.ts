import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { decodeToken, hasSessionClaims, isTokenExpired, normalizeRole, sessionKey, tokenExpiresAt } from '../utils/jwt';
import { chargeAccountIdentity, chargeGeneration, purgePendingCharges, type ChargeSession } from '../utils/pendingCharge';
import { queryClient } from '../api/queryClient';
import { olvidarCuentaVenta } from './cuentaVenta.store';

interface AuthState {
  token: string | null;
  email: string | null;
  /** Dato histórico del login. Banner y permisos usan exclusivamente el perfil remoto. */
  emailVerificado: boolean | null;
  isAuthenticated: boolean;
  login: (token: string, email: string, emailVerificado?: boolean) => void;
  /** Cambia el token de la misma sesión sin vaciar cachés ni cobros pendientes. */
  renewSession: (token: string, email?: string, emailVerificado?: boolean) => void;
  marcarEmailVerificado: () => void;
  logout: () => void;
}

export const AUTH_STORAGE_KEY = 'ordenfix-auth';

const sessionIdentity = (token: string | null, email: string | null) => {
  if (!email) return null;
  const claims = decodeToken(token);
  return [
    claims?.tallerId ?? 'sin-taller',
    normalizeRole(claims?.role) ?? 'sin-rol',
    email.trim().toLowerCase(),
  ].join(':');
};

export const authStore = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      email: null,
      emailVerificado: null,
      isAuthenticated: false,

      login: (token: string, email: string, emailVerificado?: boolean) => {
        const actual = get();
        const identidadActual = sessionIdentity(actual.token, actual.email);
        const identidadNueva = sessionIdentity(token, email);
        if (identidadActual !== identidadNueva
          || chargeAccountIdentity(actual.token, actual.isAuthenticated) !== chargeAccountIdentity(token, true)) {
          purgePendingCharges();
          olvidarCuentaVenta();
          queryClient.clear();
        }
        set({ token, email, emailVerificado: emailVerificado ?? null, isAuthenticated: true });
      },

      renewSession: (token: string, email?: string, emailVerificado?: boolean) => {
        const actual = get();
        const nextEmail = email ?? actual.email;
        // Sin email no hay identidad que conservar: la sesión no puede seguir.
        if (!nextEmail) { get().logout(); return; }
        if (!actual.isAuthenticated || sessionKey(actual.token) !== sessionKey(token)) {
          // Otra sesión (o ninguna): se comporta como un login normal.
          get().login(token, nextEmail, emailVerificado ?? actual.emailVerificado ?? undefined);
          return;
        }
        set({
          token,
          email: nextEmail,
          emailVerificado: emailVerificado ?? actual.emailVerificado,
        });
      },

      marcarEmailVerificado: () => {
        set({ emailVerificado: true });
      },

      logout: () => {
        purgePendingCharges();
        olvidarCuentaVenta();
        queryClient.clear();
        set({ token: null, email: null, emailVerificado: null, isAuthenticated: false });
      },
    }),
    {
      name: AUTH_STORAGE_KEY,
      // Al cargar: si el token persistido venció o es anterior a las sesiones
      // deslizantes (sin sid/auth_time), cerrar sesión (evita sesión fantasma).
      onRehydrateStorage: () => (state) => {
        if (state?.token && (isTokenExpired(state.token) || !hasSessionClaims(state.token))) {
          state.logout();
        }
      },
    }
  )
);

/**
 * Cross-tab sync: a renewal, login or logout in one tab reaches the others via
 * the `storage` event on the persisted key. Returns the unsubscribe function.
 */
export const startCrossTabSync = () => {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== AUTH_STORAGE_KEY && event.key !== null) return;
    let persisted: Partial<AuthState> | null = null;
    try {
      persisted = event.newValue ? (JSON.parse(event.newValue) as { state?: Partial<AuthState> }).state ?? null : null;
    } catch {
      persisted = null;
    }
    const current = authStore.getState();
    const token = persisted?.token ?? null;
    if (!persisted || !token || !persisted.email || isTokenExpired(token) || !hasSessionClaims(token)) {
      if (current.isAuthenticated) current.logout();
      return;
    }
    if (token === current.token) return;
    // Same session: adopt only a token that extends the current one, so tabs
    // renewing at once never ping-pong an older token back.
    if (current.isAuthenticated && sessionKey(token) === sessionKey(current.token)
      && (tokenExpiresAt(token) ?? 0) <= (tokenExpiresAt(current.token) ?? 0)) return;
    if (current.isAuthenticated) current.renewSession(token, persisted.email, persisted.emailVerificado ?? undefined);
    else current.login(token, persisted.email, persisted.emailVerificado ?? undefined);
  };
  window.addEventListener('storage', onStorage);
  return () => window.removeEventListener('storage', onStorage);
};

// Selector hook para componentes
export const useAuth = () => {
  const { token, email, emailVerificado, isAuthenticated, login, renewSession, marcarEmailVerificado, logout } = authStore();
  // El backend manda "ROLE_ADMIN" / "ROLE_USER"; la UI trabaja con ADMIN / USER.
  const role = normalizeRole(decodeToken(token)?.role);
  const isAdmin = role === 'ADMIN';
  return { token, email, emailVerificado, role, isAdmin, isAuthenticated, login, renewSession, marcarEmailVerificado, logout };
};

/** Scope-only guard: backend authorization remains authoritative. */
export const isChargeSessionCurrent = (session: ChargeSession) => {
  const auth = authStore.getState();
  return session.generation === chargeGeneration()
    && session.account === chargeAccountIdentity(auth.token, auth.isAuthenticated);
};
