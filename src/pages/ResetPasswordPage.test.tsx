import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it } from 'vitest';
import { API, server } from '../test/server';
import { authStore } from '../store/auth.store';
import { ResetPasswordPage } from './ResetPasswordPage';

const sessionToken = () => {
  const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '');
  const now = Math.floor(Date.now() / 1000);
  return `${b64({ alg: 'none' })}.${b64({ sub: 'titular@t.com', role: 'ROLE_ADMIN', sid: 'titular', auth_time: now, iat: now, exp: now + 3600 })}.sig`;
};

const renderPage = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>
    <MemoryRouter initialEntries={['/reset-password?token=abc']}>
      <Routes>
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/login" element={<h1>Iniciar sesión</h1>} />
      </Routes>
    </MemoryRouter>
  </QueryClientProvider>,
);

const fill = async (password: string) => {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Nueva contraseña'), password);
  await user.type(screen.getByLabelText('Repetila'), password);
  await user.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
};

describe('ResetPasswordPage password limits', () => {
  it('keeps the minimum of 6 characters', async () => {
    renderPage();
    await fill('123');
    expect(await screen.findByRole('alert')).toHaveTextContent('La contraseña debe tener al menos 6 caracteres');
  });

  it('rejects more than 72 bytes before sending, even with fewer than 72 characters', async () => {
    let called = false;
    server.use(http.post(`${API}/auth/reset-password`, () => { called = true; return HttpResponse.json({}); }));
    renderPage();
    await fill('ñ'.repeat(40));
    expect(await screen.findByRole('alert')).toHaveTextContent('Usá hasta 72 caracteres sin acentos ni emojis.');
    expect(called).toBe(false);
  });
});

describe('ResetPasswordPage with a session already open', () => {
  it('ends the local session after a successful reset so /login does not bounce into it', async () => {
    authStore.getState().login(sessionToken(), 'titular@t.com', true);
    server.use(http.post(`${API}/auth/password/reset`, () => HttpResponse.json({})));
    renderPage();
    await fill('secreto1');
    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument();
    expect(authStore.getState().isAuthenticated).toBe(false);
  });
});

describe('ResetPasswordPage privacy', () => {
  it('is kept out of search engines and referrers while mounted', () => {
    const { unmount } = renderPage();
    expect(document.querySelector('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
    expect(document.title).toBe('Restablecer contraseña · OrdenFix');
    unmount();
    expect(document.querySelector('meta[name="robots"]')).toBeNull();
  });
});
