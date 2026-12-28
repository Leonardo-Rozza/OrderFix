import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { LoginPage } from './LoginPage';
import { AccountRoute } from '../router/AccountRoute';
import { useAccountProfile } from '../router/accountProfile';
import { authStore } from '../store/auth.store';
import { clearLoginNotice, setLoginNotice, peekLoginNotice } from '../store/loginNotice';
import { clearLoginHandoff, handOffLoginState, peekLoginHandoff } from '../store/loginHandoff';
import { API, server } from '../test/server';
import { showError } from '../utils/toast';

vi.mock('../components/AuthAside', () => ({ AuthAside: () => null }));
vi.mock('../utils/toast', async (original) => ({
  ...await original<typeof import('../utils/toast')>(), showSuccess: vi.fn(), showError: vi.fn(),
}));

const profile = {
  accesoTaller: 'RESTRICTED',
  usuario: { id: 1, username: 'Titular', email: 'titular@taller.invalid', role: 'ADMIN', emailVerificado: true },
  taller: { id: 1, nombre: 'Taller de prueba', telefono: null },
};
const FreshClosure = () => <h1>Estado observado: {useAccountProfile().accesoTaller}</h1>;
const mount = (state: unknown) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const router = createMemoryRouter([
    { path: '/login', element: <LoginPage /> },
    { path: '/dashboard', element: <h1>Inicio del taller</h1> },
    { path: '/cuenta/cierre', element: <AccountRoute><FreshClosure /></AccountRoute> },
  ], { initialEntries: [{ pathname: '/login', state }] });
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
  return router;
};
beforeEach(() => {
  clearLoginHandoff();
  clearLoginNotice();
  authStore.getState().logout();
  window.history.replaceState({}, '', '/login');
  server.use(http.get(`${API}/legales/documentos`, () => HttpResponse.json([])));
  server.use(http.post(`${API}/auth/login`, () => HttpResponse.json({
    token: `header.${btoa(JSON.stringify({ sid: 'test-session', auth_time: 1, iat: 1, role: 'ROLE_ADMIN', tallerId: 1, exp: 4_000_000_000 }))}.signature`,
    email: profile.usuario.email, emailVerificado: true, type: 'Bearer',
  })));
});

describe('Login después de cerrar o restaurar el taller', () => {
  it.each([
    ['CLOSED', 'El cierre fue confirmado.'],
    ['RESTORED', 'La restauración fue confirmada.'],
    ['UNKNOWN', 'No pudimos confirmar el resultado de la operación.'],
  ])('muestra %s una sola vez y vuelve a consultar el estado remoto tras login', async (outcome, message) => {
    let profiles = 0;
    server.use(http.get(`${API}/perfil`, () => { profiles++; return HttpResponse.json(profile); }));
    const router = mount({ workshopClosureNotice: outcome, from: { pathname: '/cuenta/cierre' } });
    expect(screen.getByText(message, { exact: false })).toBeVisible();
    await waitFor(() => expect(router.state.location.state).toEqual({ from: { pathname: '/cuenta/cierre' } }));
    if (outcome === 'UNKNOWN') expect(screen.queryByText(/fue confirmado|fue confirmada/)).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Email', { exact: true }), profile.usuario.email);
    await userEvent.type(screen.getByLabelText('Contraseña', { exact: true }), 'clave-sintetica');
    await userEvent.click(screen.getByRole('button', { name: 'Ingresar' }));
    expect(await screen.findByRole('heading', { name: 'Estado observado: RESTRICTED' })).toBeVisible();
    expect(profiles).toBe(1);
    expect(router.state.location.search).toBe('');
    expect(router.state.location.state).toBeNull();
    expect(JSON.stringify(sessionStorage)).not.toContain(outcome);
    await act(async () => { await router.navigate('/login'); });
    expect(screen.queryByText(message, { exact: false })).not.toBeInTheDocument();
  });

  it('no acepta un destino externo ni un aviso desconocido desde navigation state', async () => {
    mount({ workshopClosureNotice: 'APPROVED', from: { pathname: 'https://otro.invalid' } });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Email', { exact: true }), profile.usuario.email);
    await userEvent.type(screen.getByLabelText('Contraseña', { exact: true }), 'clave-sintetica');
    await userEvent.click(screen.getByRole('button', { name: 'Ingresar' }));
    expect(await screen.findByRole('heading', { name: 'Inicio del taller' })).toBeVisible();
  });

  it('conserva el aviso existente de baja personal', () => {
    mount({ accessDeactivated: true });
    expect(screen.getByText(/Tu acceso fue desactivado/)).toBeVisible();
  });

  it('muestra una vez el aviso entregado en memoria cuando el guard redirigió sin estado', () => {
    handOffLoginState({ accessDeactivated: true });
    mount(null);
    expect(screen.getByText(/Tu acceso fue desactivado/)).toBeVisible();
    expect(peekLoginHandoff()).toBeNull();
  });

  it('recupera del handoff el aviso de cierre y el regreso a Cierre', async () => {
    handOffLoginState({ workshopClosureNotice: 'CLOSED', from: { pathname: '/cuenta/cierre' } });
    const router = mount(null);
    expect(screen.getByText(/El cierre fue confirmado/)).toBeVisible();
    await waitFor(() => expect(router.state.location.state).toEqual({ from: { pathname: '/cuenta/cierre' } }));
  });
});

describe('Login con documentos legales', () => {
  const published = (tipo: string, id: number, titulo: string) => ({
    id, tipo, version: '1.0', titulo, sha256: 'a'.repeat(64), publicadoEn: '2026-12-11T12:00:00Z', contenido: '# x',
  });

  it('links to the published documents and shows nothing when none is published', async () => {
    server.use(http.get(`${API}/legales/documentos`, () => HttpResponse.json([
      published('TERMINOS', 1, 'Términos y Condiciones'), published('PRIVACIDAD', 2, 'Política de Privacidad'),
    ])));
    mount(undefined);
    expect(await screen.findByRole('link', { name: 'Términos y Condiciones' })).toHaveAttribute('href', '/terminos');
    expect(screen.getByRole('link', { name: 'Política de Privacidad' })).toHaveAttribute('href', '/privacidad');
  });

  it('shows no legal links when nothing is published', async () => {
    mount(undefined);
    await userEvent.type(screen.getByLabelText('Email', { exact: true }), 'a@b.co');
    expect(screen.queryByRole('navigation', { name: 'Documentos legales' })).not.toBeInTheDocument();
  });

  it('shows the consumer buttons without depending on the published documents', () => {
    mount(undefined);
    expect(screen.getByRole('link', { name: 'Botón de arrepentimiento' })).toHaveAttribute('href', '/arrepentimiento');
    expect(screen.getByRole('link', { name: 'Botón de baja de servicio' })).toHaveAttribute('href', '/baja');
  });

  it.each([
    ['idle', 'Cerramos tu sesión por inactividad. Ingresá de nuevo.'],
    ['max', 'Tu sesión venció. Ingresá de nuevo.'],
  ])('avisa una sola vez el cierre de sesión (%s)', async (reason, message) => {
    const router = mount({ sessionExpired: reason });
    expect(screen.getByRole('status')).toHaveTextContent(message);
    await waitFor(() => expect(router.state.location.state).toBeNull());
    expect(screen.getByRole('status')).toHaveTextContent(message);
    await act(async () => { await router.navigate('/dashboard'); });
    await act(async () => { await router.navigate('/login'); });
    expect(screen.queryByText(message)).not.toBeInTheDocument();
  });

  it('toma el aviso de inactividad del handoff en memoria si el guard redirigió sin estado', () => {
    handOffLoginState({ sessionExpired: 'idle' });
    mount(undefined);
    expect(screen.getByRole('status')).toHaveTextContent('Cerramos tu sesión por inactividad.');
  });

  it('ignora un motivo de cierre desconocido', () => {
    mount({ sessionExpired: 'otro' });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  describe('taller en plan gratis (solo titular)', () => {
    const MENSAJE = 'Tu taller volvió al plan gratis. Pedile al titular que active PRO para volver a entrar.';

    it('muestra el aviso guardado al cerrar la sesión y lo consume', async () => {
      setLoginNotice('plan-free-solo-titular');
      const router = mount(undefined);
      expect(screen.getByRole('status')).toHaveTextContent(MENSAJE);
      expect(peekLoginNotice()).toBeNull();
      await act(async () => { await router.navigate('/dashboard'); });
      await act(async () => { await router.navigate('/login'); });
      expect(screen.queryByText(MENSAJE)).not.toBeInTheDocument();
    });

    it('explica el 403 del login con el mensaje del plan y no inicia sesión', async () => {
      server.use(http.post(`${API}/auth/login`, () => HttpResponse.json(
        { code: 'PLAN_FREE_SOLO_TITULAR', message: 'crudo' }, { status: 403 },
      )));
      vi.mocked(showError).mockClear();
      mount(undefined);
      await userEvent.type(screen.getByLabelText('Email', { exact: true }), 'empleado@taller.test');
      await userEvent.type(screen.getByLabelText('Contraseña', { exact: true }), 'clave-sintetica');
      await userEvent.click(screen.getByRole('button', { name: 'Ingresar' }));
      expect(await screen.findByRole('status')).toHaveTextContent(MENSAJE);
      expect(authStore.getState().isAuthenticated).toBe(false);
      // The inline notice is the only message: no toast repeats it.
      expect(screen.getAllByText(MENSAJE)).toHaveLength(1);
      expect(showError).not.toHaveBeenCalled();
    });
  });
});
