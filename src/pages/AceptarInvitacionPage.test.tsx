import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API, server } from '../test/server';
import { authStore } from '../store/auth.store';

const toast = vi.hoisted(() => ({ showSuccess: vi.fn(), showError: vi.fn() }));
vi.mock('../utils/toast', async (original) => ({ ...await original<typeof import('../utils/toast')>(), ...toast }));

import { AceptarInvitacionPage } from './AceptarInvitacionPage';

const sessionToken = () => {
  const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '');
  const now = Math.floor(Date.now() / 1000);
  return `${b64({ alg: 'none' })}.${b64({ sub: 'titular@t.com', role: 'ROLE_ADMIN', sid: 'titular', auth_time: now, iat: now, exp: now + 3600 })}.sig`;
};

const renderPage = (url = '/invitacion?token=abc') => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/invitacion" element={<AceptarInvitacionPage />} />
        <Route path="/login" element={<h1>Iniciar sesión</h1>} />
      </Routes>
    </MemoryRouter>
  </QueryClientProvider>,
);

const fill = async (password: string, repeat = password) => {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Contraseña'), password);
  await user.type(screen.getByLabelText('Repetila'), repeat);
  await user.click(screen.getByRole('button', { name: 'Crear contraseña' }));
};

describe('AceptarInvitacionPage', () => {
  beforeEach(() => { authStore.getState().logout(); toast.showSuccess.mockClear(); toast.showError.mockClear(); });

  it('sends the token and the password, then goes to login with a success message', async () => {
    let body: unknown;
    server.use(http.post(`${API}/auth/invitacion/aceptar`, async ({ request }) => {
      body = await request.json();
      return HttpResponse.json({ message: 'ok' });
    }));
    renderPage();
    await fill('secreto1');
    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument();
    expect(body).toEqual({ token: 'abc', nuevaPassword: 'secreto1' });
    expect(toast.showSuccess).toHaveBeenCalledWith('Listo, ya tenés tu contraseña. Ingresá con tu email.');
  });

  it('ends a session left open on this browser so the invited person does not land in it', async () => {
    authStore.getState().login(sessionToken(), 'titular@t.com', true);
    server.use(http.post(`${API}/auth/invitacion/aceptar`, () => HttpResponse.json({ message: 'ok' })));
    renderPage();
    await fill('secreto1');
    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument();
    expect(authStore.getState().isAuthenticated).toBe(false);
    expect(authStore.getState().token).toBeNull();
  });

  it('says the rule up front', () => {
    renderPage();
    expect(screen.getByText('Usá entre 6 y 72 caracteres, sin acentos ni emojis.')).toBeInTheDocument();
  });

  it('keeps the minimum of 6 characters and does not call the backend', async () => {
    let called = false;
    server.use(http.post(`${API}/auth/invitacion/aceptar`, () => { called = true; return HttpResponse.json({}); }));
    renderPage();
    await fill('123');
    expect(await screen.findByRole('alert')).toHaveTextContent('La contraseña debe tener al menos 6 caracteres');
    expect(called).toBe(false);
  });

  it('rejects more than 72 bytes even with fewer than 72 characters', async () => {
    renderPage();
    await fill('ñ'.repeat(40));
    expect(await screen.findByRole('alert')).toHaveTextContent('Usá hasta 72 caracteres sin acentos ni emojis.');
  });

  it('checks that both passwords match', async () => {
    renderPage();
    await fill('secreto1', 'secreto2');
    expect(await screen.findByRole('alert')).toHaveTextContent('Las contraseñas no coinciden');
  });

  it('explains an expired or used link and tells the person what to do', async () => {
    server.use(http.post(`${API}/auth/invitacion/aceptar`, () => HttpResponse.json({ code: 'INVITACION_INVALIDA', message: 'x' }, { status: 400 })));
    renderPage();
    await fill('secreto1');
    expect(await screen.findByRole('heading', { name: 'Esta invitación ya no sirve' })).toBeInTheDocument();
    expect(screen.getByText('El link de la invitación venció o ya se usó. Pedile al titular del taller que te la reenvíe.')).toBeInTheDocument();
    expect(toast.showError).not.toHaveBeenCalled();
    expect(screen.getByRole('link', { name: 'Ir a iniciar sesión' })).toHaveAttribute('href', '/login');
  });

  it('shows PASSWORD_DEMASIADO_LARGA next to the fields', async () => {
    server.use(http.post(`${API}/auth/invitacion/aceptar`, () => HttpResponse.json({ code: 'PASSWORD_DEMASIADO_LARGA', message: 'x' }, { status: 400 })));
    renderPage();
    await fill('secreto1');
    expect(await screen.findByRole('alert')).toHaveTextContent('La contraseña es demasiado larga');
  });

  it('without a token it explains the link is incomplete', () => {
    renderPage('/invitacion');
    expect(screen.getByRole('heading', { name: 'Link incompleto' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Contraseña')).not.toBeInTheDocument();
  });
});

describe('AceptarInvitacionPage privacy', () => {
  it('is kept out of search engines and referrers while mounted', () => {
    const { unmount } = renderPage();
    expect(document.querySelector('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
    expect(document.title).toBe('Aceptar invitación · OrdenFix');
    unmount();
    expect(document.querySelector('meta[name="robots"]')).toBeNull();
  });
});
