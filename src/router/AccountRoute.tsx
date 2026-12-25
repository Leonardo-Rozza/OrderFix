import { useEffect, useState, type ReactNode } from 'react';
import { Navigate } from 'react-router';
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { EMAIL_VERIFICATION_REQUIRED_EVENT } from '../api/axios';
import { queryKeys } from '../api/queryKeys';
import { fetchPerfil, PERFIL_KEY } from '../api/queries/perfil.queries';
import { authStore, useAuth } from '../store/auth.store';
import { isTokenExpired, sessionKey } from '../utils/jwt';
import { ErrorState } from '../components/ErrorState';
import { Loader } from '../components/Loader';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { AccountProfileContext, AccountSessionStatusContext } from './accountProfile';
import type { Perfil } from '../types';

const operationalRoots = new Set<string>(Object.entries(queryKeys)
  .filter(([name]) => name !== 'perfil' && name !== 'seguimiento' && name !== 'suscripcion')
  .flatMap(([, keys]) => [keys.all[0], ...('details' in keys ? [keys.details[0]] : [])]));

/** Sesión (sid) con la que se escribió el perfil en caché: otra sesión no reutiliza ese perfil. */
const profileOwner = new WeakMap<QueryClient, string>();

const AccountSession = ({ sessionId, children, purpose }: { sessionId: string; children: ReactNode; purpose: 'account' | 'session' }) => {
  // Una entrada a Cuenta siempre exige una observación nueva. No guarda tokens
  // en query keys ni reutiliza el perfil visual que puede seguir fresco en caché.
  const [scope] = useState(() => crypto.randomUUID());
  const client = useQueryClient();
  // El perfil en caché sólo se publica en el shell de espera (account) o como
  // dato inicial de una sesión que se revalida igual. authStore vacía la caché
  // al cambiar de identidad, por lo que nunca cruza cuentas.
  const cachedState = client.getQueryState<Perfil>(PERFIL_KEY);
  const cachedProfile = profileOwner.get(client) === sessionId ? cachedState : undefined;
  // Un perfil viejo que bloquea el acceso no decide: pudo restaurarse el taller o
  // verificarse el email, y redirigir con ese dato expulsaría a un usuario habilitado.
  const grantsAccess = cachedProfile?.data?.accesoTaller !== 'RESTRICTED'
    && cachedProfile?.data?.usuario.emailVerificado !== false;
  const profile = useQuery({
    queryKey: ['account-session', scope],
    ...(purpose === 'session' && cachedProfile?.data && grantsAccess
      ? { initialData: cachedProfile.data, initialDataUpdatedAt: cachedProfile.dataUpdatedAt } : {}),
    queryFn: async ({ signal }) => {
      const data = await fetchPerfil(signal, 20_000);
      if (!signal.aborted && sessionKey(authStore.getState().token) === sessionId) {
        client.setQueryData(PERFIL_KEY, data);
        profileOwner.set(client, sessionId);
      }
      return data;
    },
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
  const status = isAxiosError(profile.error) ? profile.error.response?.status : undefined;
  const invalid = status === 401 || status === 403;

  useEffect(() => {
    if (invalid && sessionKey(authStore.getState().token) === sessionId) authStore.getState().logout();
  }, [invalid, sessionId]);

  useEffect(() => {
    const onVerificationRequired = (event: Event) => {
      if ((event as CustomEvent<{ sessionId: string }>).detail?.sessionId !== sessionId || sessionKey(authStore.getState().token) !== sessionId) return;
      const key = ['account-session', scope];
      void client.cancelQueries({ queryKey: key });
      const pending = (previous: Perfil | undefined) => previous
        ? { ...previous, usuario: { ...previous.usuario, emailVerificado: false } } : previous;
      client.setQueryData<Perfil>(key, pending);
      client.setQueryData<Perfil>(PERFIL_KEY, pending);
      void client.invalidateQueries({ queryKey: key });
    };
    window.addEventListener(EMAIL_VERIFICATION_REQUIRED_EVENT, onVerificationRequired);
    return () => window.removeEventListener(EMAIL_VERIFICATION_REQUIRED_EVENT, onVerificationRequired);
  }, [client, scope, sessionId]);

  useEffect(() => {
    if (profile.data?.usuario.emailVerificado !== false) return;
    const filter = { predicate: (query: { queryKey: readonly unknown[] }) => operationalRoots.has(String(query.queryKey[0])) };
    void client.cancelQueries(filter);
    client.removeQueries(filter);
  }, [client, profile.data?.usuario.emailVerificado]);

  if (invalid) return <Navigate to="/login" replace />;
  if (profile.isPending) {
    const label = purpose === 'account' ? 'Validando acceso a Cuenta…' : 'Validando sesión…';
    // Con perfil en caché la espera conserva el shell; el contenido sigue esperando al perfil fresco.
    if (purpose === 'account' && cachedProfile?.data) return (
      <AccountProfileContext value={cachedProfile.data}>
        <DashboardLayout accountMode title="Tu cuenta">
          <div role="status" aria-live="polite" className="space-y-4">
            <span className="sr-only">{label}</span>
            <div className="ofx-skel h-8 w-48 max-w-full rounded-lg" />
            <div className="ofx-skel h-40 w-full rounded-2xl" />
            <div className="ofx-skel h-24 w-full rounded-2xl" />
          </div>
        </DashboardLayout>
      </AccountProfileContext>
    );
    return (
      <div className="flex min-h-[50vh] items-center justify-center" role="status" aria-live="polite">
        <Loader size="lg" />
        <span className="sr-only">{label}</span>
      </div>
    );
  }
  // En sesión, un fallo de revalidación con datos no reemplaza la app (se perdería lo que el usuario escribe).
  if (profile.isError && (purpose === 'account' || !profile.data)) return (
    <div className="mx-auto max-w-lg px-4 text-center">
      <ErrorState error={profile.error} title={purpose === 'account' ? 'No pudimos validar tu cuenta' : 'No pudimos validar tu sesión'}
        message="Revisá tu conexión e intentá de nuevo. Tu sesión sigue abierta."
        onRetry={() => void profile.refetch()} />
      <button type="button" onClick={() => authStore.getState().logout()}
        className="min-h-11 rounded-lg px-4 text-sm font-semibold text-primary underline focus-visible:outline focus-visible:outline-primary">
        Cerrar sesión
      </button>
    </div>
  );
  return <AccountProfileContext value={profile.data}>
    <AccountSessionStatusContext value={{ isFetching: profile.isFetching, error: profile.error, refetch: profile.refetch }}>
      {children}
    </AccountSessionStatusContext>
  </AccountProfileContext>;
};

/** Cuenta requiere sesión remota vigente, sin depender de funciones comerciales. */
export const AccountRoute = ({ children, purpose = 'account' }: { children: ReactNode; purpose?: 'account' | 'session' }) => {
  const { token, isAuthenticated } = useAuth();
  if (!isAuthenticated || !token || isTokenExpired(token)) return <Navigate to="/login" replace />;
  // También descarta lectores/historial pendientes al cambiar de sesión; renovar el token no la cambia.
  const sessionId = sessionKey(token)!;
  return <AccountSession key={sessionId} sessionId={sessionId} purpose={purpose}>{children}</AccountSession>;
};
