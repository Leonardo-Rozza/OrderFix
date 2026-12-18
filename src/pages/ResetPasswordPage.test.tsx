import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it } from 'vitest';
import { API, server } from '../test/server';
import { ResetPasswordPage } from './ResetPasswordPage';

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
