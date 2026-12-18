import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server, API } from '../test/server';
import { authStore } from '../store/auth.store';
import { AccountRoute } from './AccountRoute';
import { ProtectedRoute } from './guards';
import { queryClient as appQueryClient } from '../api/queryClient';
import { useAccountProfile } from './accountProfile';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { PERFIL_KEY } from '../api/queries/perfil.queries';
import type { Perfil } from '../types';

vi.mock('../components/ThemeToggle', () => ({ ThemeToggle: () => null }));

const token = (email = 'ana@taller.test', expired = false) => {
  const encode = (data: object) => btoa(JSON.stringify(data)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `${encode({ alg: 'HS256' })}.${encode({ sid: `session-${email}`, auth_time: 1, iat: 1, sub: email, role: 'ROLE_ADMIN', tallerId: 1,
    exp: Math.floor(Date.now() / 1000) + (expired ? -60 : 3600) })}.firma`;
};
const profile: Perfil = {
  usuario: { id: 1, username: 'Ana', email: 'ana@taller.test', role: 'ADMIN', emailVerificado: true },
  taller: { id: 1, nombre: 'Taller Uno', telefono: null },
};
const Identity = () => {
  const profile = useAccountProfile();
  return <><p>Perfil privado: {profile.usuario.email}</p><p>Acceso: {profile.accesoTaller ?? 'anterior'}</p></>;
};
const mount = (layout = false, client = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  purpose: 'account' | 'session' = 'account') => ({
  client,
  ...render(<QueryClientProvider client={client}><MemoryRouter initialEntries={['/cuenta']}><Routes>
    <Route path="/cuenta" element={<AccountRoute purpose={purpose}>{layout
      ? <DashboardLayout accountMode title="Cuenta"><Identity /></DashboardLayout> : <Identity />}</AccountRoute>} />
    <Route path="/login" element={<p>LOGIN</p>} />
  </Routes></MemoryRouter></QueryClientProvider>),
});

beforeEach(() => {
  authStore.getState().logout();
  window.history.replaceState({}, '', '/login');
});

describe('acceso independiente a Cuenta', () => {
  it('conserva el estado restringido y limita la navegación sin consultar suscripción', async () => {
    let subscriptions = 0;
    server.use(
      http.get(`${API}/perfil`, () => HttpResponse.json({ ...profile, accesoTaller: 'RESTRICTED' })),
      http.get(`${API}/suscripcion`, () => { subscriptions++; return new HttpResponse(null, { status: 423 }); }),
    );
    authStore.getState().login(token(), profile.usuario.email);
    mount(true);
    expect(await screen.findByText('Acceso: RESTRICTED')).toBeVisible();
    expect(screen.getAllByRole('link').every((link) => ['#contenido', '/cuenta'].includes(link.getAttribute('href')!))).toBe(true);
    expect(screen.queryByRole('link', { name: 'Reparaciones' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Más' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeVisible();
    expect(subscriptions).toBe(0);
  });

  it.each(['UNKNOWN', null, 1])('un estado de acceso desconocido %s falla cerrado', async (accesoTaller) => {
    server.use(http.get(`${API}/perfil`, () => HttpResponse.json({ ...profile, accesoTaller })));
    authStore.getState().login(token(), profile.usuario.email);
    mount();
    expect(await screen.findByText('No pudimos validar tu cuenta')).toBeInTheDocument();
    expect(screen.queryByText(/Perfil privado:/)).not.toBeInTheDocument();
  });
  it.each([false, true])('redirige sin sesión válida (vencida: %s) sin pedir perfil', (expired) => {
    if (expired) authStore.getState().login(token(undefined, true), profile.usuario.email);
    mount();
    expect(screen.getByText('LOGIN')).toBeInTheDocument();
  });

  it('exige perfil remoto aun con caché fresca, y el layout no consulta suscripción', async () => {
    let release!: () => void;
    const pending = new Promise<void>((resolve) => { release = resolve; });
    let requests = 0;
    let subscriptionRequests = 0;
    server.use(
      http.get(`${API}/perfil`, async () => { requests++; await pending; return HttpResponse.json(profile); }),
      http.get(`${API}/suscripcion`, () => { subscriptionRequests++; return new HttpResponse(null, { status: 500 }); }),
    );
    authStore.getState().login(token(), profile.usuario.email);
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
    client.setQueryData(PERFIL_KEY, { ...profile, usuario: { ...profile.usuario, email: 'cache@vieja.test' } });
    mount(true, client);
    expect(screen.getByText('Validando acceso a Cuenta…')).toBeInTheDocument();
    expect(screen.queryByText(/Perfil privado:/)).not.toBeInTheDocument();
    release();
    expect(await screen.findByText('Perfil privado: ana@taller.test')).toBeInTheDocument();
    expect(screen.queryByText(/cache@vieja.test/)).not.toBeInTheDocument();
    expect(requests).toBe(1);
    expect(subscriptionRequests).toBe(0);
  });

  it.each([401, 403])('cierra la sesión ante perfil %s', async (status) => {
    server.use(http.get(`${API}/perfil`, () => new HttpResponse(null, { status })));
    authStore.getState().login(token(), profile.usuario.email);
    mount();
    expect(await screen.findByText('LOGIN')).toBeInTheDocument();
    expect(authStore.getState().isAuthenticated).toBe(false);
    expect(screen.queryByText(/Perfil privado:/)).not.toBeInTheDocument();
  });

  it('un 503 permite reintentar sin perder la sesión ni exponer el perfil', async () => {
    let requests = 0;
    server.use(http.get(`${API}/perfil`, () => ++requests === 1
      ? new HttpResponse(null, { status: 503 }) : HttpResponse.json(profile)));
    authStore.getState().login(token(), profile.usuario.email);
    mount();
    expect(await screen.findByText('No pudimos validar tu cuenta')).toBeInTheDocument();
    expect(screen.queryByText(/Perfil privado:/)).not.toBeInTheDocument();
    expect(authStore.getState().isAuthenticated).toBe(true);
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Perfil privado: ana@taller.test')).toBeInTheDocument();
    expect(requests).toBe(2);
  });

  it('un perfil mal formado falla cerrado y permite cerrar sesión', async () => {
    server.use(http.get(`${API}/perfil`, () => HttpResponse.json({ usuario: { role: 'SUPERADMIN' } })));
    authStore.getState().login(token(), profile.usuario.email);
    mount();
    expect(await screen.findByText('No pudimos validar tu cuenta')).toBeInTheDocument();
    expect(screen.queryByText(/Perfil privado:/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    expect(await screen.findByText('LOGIN')).toBeInTheDocument();
  });

  it('descarta el perfil anterior al cambiar la sesión y vuelve a validar', async () => {
    let release!: () => void;
    const pending = new Promise<void>((resolve) => { release = resolve; });
    let requests = 0;
    server.use(http.get(`${API}/perfil`, async () => {
      if (++requests === 1) return HttpResponse.json(profile);
      await pending;
      return HttpResponse.json({ ...profile, usuario: { ...profile.usuario, id: 2, email: 'bea@taller.test' } });
    }));
    authStore.getState().login(token(), profile.usuario.email);
    mount();
    expect(await screen.findByText('Perfil privado: ana@taller.test')).toBeInTheDocument();
    act(() => authStore.getState().login(token('bea@taller.test'), 'bea@taller.test'));
    expect(screen.queryByText('Perfil privado: ana@taller.test')).not.toBeInTheDocument();
    expect(screen.getByText('Validando acceso a Cuenta…')).toBeInTheDocument();
    release();
    expect(await screen.findByText('Perfil privado: bea@taller.test')).toBeInTheDocument();
    expect(requests).toBe(2);
  });

  it('renovar el token de la misma sesión no reinicia la validación ni la pantalla', async () => {
    let requests = 0;
    server.use(http.get(`${API}/perfil`, () => { requests++; return HttpResponse.json(profile); }));
    authStore.getState().login(token(), profile.usuario.email);
    mount();
    expect(await screen.findByText('Perfil privado: ana@taller.test')).toBeInTheDocument();
    const renewed = `${token().split('.').slice(0, 2).join('.')}.renovado`;
    act(() => authStore.getState().renewSession(renewed, profile.usuario.email));
    expect(authStore.getState().token).toBe(renewed);
    expect(screen.getByText('Perfil privado: ana@taller.test')).toBeInTheDocument();
    expect(screen.queryByText('Validando acceso a Cuenta…')).not.toBeInTheDocument();
    expect(requests).toBe(1);
  });

  it('cancela el perfil pendiente al cambiar identidad e ignora su respuesta tardía', async () => {
    let release!: () => void;
    const pending = new Promise<void>((resolve) => { release = resolve; });
    let firstStarted = false;
    server.use(http.get(`${API}/perfil`, async ({ request }) => {
      if (request.headers.get('authorization') === `Bearer ${token()}`) {
        firstStarted = true;
        await pending;
        return HttpResponse.json(profile);
      }
      return HttpResponse.json({ ...profile, usuario: { ...profile.usuario, id: 2, email: 'bea@taller.test' } });
    }));
    authStore.getState().login(token(), profile.usuario.email);
    const { client } = mount();
    await waitFor(() => expect(firstStarted).toBe(true));
    act(() => authStore.getState().login(token('bea@taller.test'), 'bea@taller.test'));
    expect(await screen.findByText('Perfil privado: bea@taller.test')).toBeInTheDocument();
    await act(async () => { release(); await pending; });
    expect(screen.queryByText('Perfil privado: ana@taller.test')).not.toBeInTheDocument();
    expect(client.getQueryData<Perfil>(PERFIL_KEY)?.usuario.email).toBe('bea@taller.test');
  });
});

/** Deja el perfil en caché como lo hace la app: una sesión validada previamente con este token. */
const cached = async (client: QueryClient, value: Partial<Perfil> & { accesoTaller?: 'OPERATIVE' | 'RESTRICTED' } = {}) => {
  // Una sola respuesta: las siguientes llegan al handler propio de cada test.
  server.use(http.get(`${API}/perfil`, () => HttpResponse.json({ ...profile, ...value }), { once: true }));
  const warm = render(<QueryClientProvider client={client}><MemoryRouter>
    <AccountRoute purpose="session"><p>CALENTADO</p></AccountRoute></MemoryRouter></QueryClientProvider>);
  await screen.findByText('CALENTADO');
  warm.unmount();
};
const slowProfile = (body: () => Response | Promise<Response> = () => HttpResponse.json(profile)) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  let requests = 0;
  server.use(http.get(`${API}/perfil`, async () => { requests++; await gate; return body(); }));
  return { release, requests: () => requests };
};

describe('Cuenta conserva el shell mientras valida', () => {
  it('con perfil en caché muestra menú, título y esqueleto, pero no el contenido hasta validar', async () => {
    const { release } = slowProfile();
    authStore.getState().login(token(), profile.usuario.email);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await cached(client);
    const { container } = mount(true, client);
    expect(screen.getByRole('status')).toHaveTextContent('Validando acceso a Cuenta…');
    expect(screen.getAllByRole('navigation', { name: 'Principal' }).length).toBeGreaterThan(0);
    expect(screen.getByRole('heading', { name: 'Tu cuenta' })).toBeInTheDocument();
    expect(container.querySelector('main .ofx-skel')).not.toBeNull();
    expect(screen.queryByText(/Perfil privado:/)).not.toBeInTheDocument();
    release();
    expect(await screen.findByText('Perfil privado: ana@taller.test')).toBeInTheDocument();
  });

  it('el menú de espera respeta un perfil en caché restringido', async () => {
    const { release } = slowProfile();
    authStore.getState().login(token(), profile.usuario.email);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await cached(client, { accesoTaller: 'RESTRICTED' });
    mount(true, client);
    expect(screen.getByText('Validando acceso a Cuenta…')).toBeInTheDocument();
    const links = screen.getAllByRole('link');
    expect(links.some((link) => link.getAttribute('href') === '/cuenta')).toBe(true);
    expect(links.every((link) => ['#contenido', '/cuenta'].includes(link.getAttribute('href')!))).toBe(true);
    release();
    expect(await screen.findByText('Acceso: anterior')).toBeInTheDocument();
  });

  it('sin perfil en caché sigue mostrando sólo el Loader', async () => {
    const { release } = slowProfile();
    authStore.getState().login(token(), profile.usuario.email);
    mount(true);
    expect(screen.getByText('Validando acceso a Cuenta…')).toBeInTheDocument();
    expect(screen.queryByText('Saltar al contenido')).not.toBeInTheDocument();
    release();
    expect(await screen.findByText('Perfil privado: ana@taller.test')).toBeInTheDocument();
  });
});

describe('sesión validada en segundo plano', () => {
  it('renderiza al instante con el perfil en caché y lo revalida de verdad', async () => {
    const { release, requests } = slowProfile(() => HttpResponse.json({ ...profile, usuario: { ...profile.usuario, username: 'Ana Nueva' } }));
    authStore.getState().login(token(), profile.usuario.email);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
    await cached(client);
    const Name = () => <p>Nombre: {useAccountProfile().usuario.username}</p>;
    render(<QueryClientProvider client={client}><MemoryRouter><AccountRoute purpose="session"><Name /></AccountRoute></MemoryRouter></QueryClientProvider>);
    expect(screen.getByText('Nombre: Ana')).toBeInTheDocument();
    await waitFor(() => expect(requests()).toBe(1));
    release();
    expect(await screen.findByText('Nombre: Ana Nueva')).toBeInTheDocument();
    expect(client.getQueryData<Perfil>(PERFIL_KEY)?.usuario.username).toBe('Ana Nueva');
  });

  it('sin caché espera la validación y un primer fallo muestra la pantalla de error', async () => {
    server.use(http.get(`${API}/perfil`, () => new HttpResponse(null, { status: 503 })));
    authStore.getState().login(token(), profile.usuario.email);
    mount(false, undefined, 'session');
    expect(await screen.findByText('No pudimos validar tu sesión')).toBeInTheDocument();
    expect(screen.queryByText(/Perfil privado:/)).not.toBeInTheDocument();
  });

  it('un fallo no auth en segundo plano conserva la pantalla en lugar de reemplazarla', async () => {
    server.use(http.get(`${API}/perfil`, () => new HttpResponse(null, { status: 503 })));
    authStore.getState().login(token(), profile.usuario.email);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await cached(client);
    mount(false, client, 'session');
    await waitFor(() => expect(client.getQueryCache().find({ queryKey: ['account-session'], exact: false })?.state.status).toBe('error'));
    expect(screen.getByText('Perfil privado: ana@taller.test')).toBeInTheDocument();
    expect(screen.queryByText('No pudimos validar tu sesión')).not.toBeInTheDocument();
    expect(authStore.getState().isAuthenticated).toBe(true);
  });

  it.each([401, 403])('un %s en segundo plano sí cierra la sesión', async (status) => {
    server.use(http.get(`${API}/perfil`, () => new HttpResponse(null, { status })));
    authStore.getState().login(token(), profile.usuario.email);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await cached(client);
    mount(false, client, 'session');
    expect(await screen.findByText('LOGIN')).toBeInTheDocument();
    expect(authStore.getState().isAuthenticated).toBe(false);
  });

  it('el propósito account mantiene la pantalla de error ante un fallo posterior', async () => {
    server.use(http.get(`${API}/perfil`, () => new HttpResponse(null, { status: 503 })));
    authStore.getState().login(token(), profile.usuario.email);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await cached(client);
    mount(false, client);
    expect(await screen.findByText('No pudimos validar tu cuenta')).toBeInTheDocument();
  });

  it('la caché nunca cruza identidades: logout y cambio de usuario la vacían', async () => {
    authStore.getState().login(token(), profile.usuario.email);
    appQueryClient.setQueryData(PERFIL_KEY, profile);
    authStore.getState().logout();
    expect(appQueryClient.getQueryData(PERFIL_KEY)).toBeUndefined();

    authStore.getState().login(token(), profile.usuario.email);
    appQueryClient.setQueryData(PERFIL_KEY, profile);
    authStore.getState().login(token('bea@taller.test'), 'bea@taller.test');
    expect(appQueryClient.getQueryData(PERFIL_KEY)).toBeUndefined();

    const { release } = slowProfile(() => HttpResponse.json({ ...profile, usuario: { ...profile.usuario, email: 'bea@taller.test' } }));
    mount(false, appQueryClient, 'session');
    expect(screen.queryByText(/ana@taller.test/)).not.toBeInTheDocument();
    expect(screen.getByText('Validando sesión…')).toBeInTheDocument();
    release();
    expect(await screen.findByText('Perfil privado: bea@taller.test')).toBeInTheDocument();
  });
});

describe('revalidación que cambia el acceso', () => {
  const protectedMount = (client: QueryClient) => render(<QueryClientProvider client={client}>
    <MemoryRouter initialEntries={['/priv']}><Routes>
      <Route path="/priv" element={<ProtectedRoute><p>PRIVADO</p></ProtectedRoute>} />
      <Route path="/cuenta" element={<p>CUENTA</p>} />
      <Route path="/login" element={<p>LOGIN</p>} />
    </Routes></MemoryRouter></QueryClientProvider>);
  const subscription = () => http.get(`${API}/suscripcion`, () => HttpResponse.json({
    plan: 'FREE', estado: 'ACTIVA', fechaInicio: '2026-08-01', fechaFinTrial: null, proximoCobro: null,
    reparacionesEsteMes: 0, limiteReparacionesMes: 20, funciones: { inventario: false, cobros: false, empleadosMultiples: false },
  }));

  it('un perfil restringido tras revalidar redirige a Cuenta aunque la caché dijera operativo', async () => {
    const { release } = slowProfile(() => HttpResponse.json({ ...profile, accesoTaller: 'RESTRICTED' }));
    server.use(subscription());
    authStore.getState().login(token(), profile.usuario.email);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await cached(client, { accesoTaller: 'OPERATIVE' });
    protectedMount(client);
    release();
    expect(await screen.findByText('CUENTA')).toBeInTheDocument();
  });

  it.each([
    ['restringido', { accesoTaller: 'RESTRICTED' as const }],
    ['sin email verificado', { usuario: { ...profile.usuario, emailVerificado: false } }],
  ])('un perfil en caché %s no decide el acceso: espera la respuesta nueva', async (_, blocked) => {
    const { release } = slowProfile();
    server.use(subscription());
    authStore.getState().login(token(), profile.usuario.email);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await cached(client, blocked);
    protectedMount(client);
    expect(screen.getByText('Validando sesión…')).toBeInTheDocument();
    expect(screen.queryByText('CUENTA')).not.toBeInTheDocument();
    expect(screen.queryByText('Tu taller está a un paso')).not.toBeInTheDocument();
    release();
    expect(await screen.findByText('PRIVADO')).toBeInTheDocument();
  });

  it('un email no verificado tras revalidar muestra la vista previa', async () => {
    const { release } = slowProfile(() => HttpResponse.json({ ...profile, usuario: { ...profile.usuario, emailVerificado: false } }));
    server.use(subscription());
    authStore.getState().login(token(), profile.usuario.email);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await cached(client);
    protectedMount(client);
    release();
    await waitFor(() => expect(screen.queryByText('PRIVADO')).not.toBeInTheDocument());
    expect(screen.queryByText('CUENTA')).not.toBeInTheDocument();
    expect(await screen.findByText('Tu taller está a un paso')).toBeInTheDocument();
  });
});
