import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server, API } from '../test/server';
import { renderWithProviders } from '../test/renderWithProviders';
import { authStore } from '../store/auth.store';

const toast = vi.hoisted(() => ({ showSuccess: vi.fn(), showError: vi.fn() }));
vi.mock('../utils/toast', async (original) => ({ ...await original<typeof import('../utils/toast')>(), ...toast }));

import { AccountPasswordForm } from './AccountPasswordForm';

const token = (sid: string) => {
  const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '');
  const now = Math.floor(Date.now() / 1000);
  return `${b64({ alg: 'none' })}.${b64({ sub: 'a@t.com', role: 'ROLE_ADMIN', sid, auth_time: now, iat: now, exp: now + 3600 })}.sig`;
};

const input = (label: string) => screen.getByLabelText(label, { selector: 'input' });

const fill = async (user: ReturnType<typeof userEvent.setup>, actual: string, nueva: string, repetida = nueva) => {
  await user.type(input('Contraseña actual'), actual);
  await user.type(input('Contraseña nueva'), nueva);
  await user.type(input('Repetí la contraseña nueva'), repetida);
  await user.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
};

describe('AccountPasswordForm', () => {
  beforeEach(() => {
    toast.showSuccess.mockClear();
    toast.showError.mockClear();
    authStore.getState().logout();
  });

  it('says the rule and what happens to the other sessions', () => {
    renderWithProviders(<AccountPasswordForm />);
    expect(screen.getByText('Usá entre 6 y 72 caracteres, sin acentos ni emojis.')).toBeInTheDocument();
    expect(screen.getByText('Al cambiarla cerramos tus otras sesiones; esta sigue abierta.')).toBeInTheDocument();
  });

  it('changes the password, swaps the stored token, stays signed in and clears the fields', async () => {
    const user = userEvent.setup();
    const oldToken = token('old');
    const newToken = token('new');
    authStore.getState().login(oldToken, 'a@t.com', true);
    let body: unknown;
    server.use(http.post(`${API}/cuenta/password`, async ({ request }) => {
      body = await request.json();
      return HttpResponse.json({ token: newToken, type: 'Bearer', email: 'a@t.com', emailVerificado: true });
    }));
    renderWithProviders(<AccountPasswordForm />);
    await fill(user, 'vieja123', 'nueva123');
    await waitFor(() => expect(authStore.getState().token).toBe(newToken));
    expect(body).toEqual({ passwordActual: 'vieja123', nuevaPassword: 'nueva123' });
    expect(authStore.getState().isAuthenticated).toBe(true);
    await waitFor(() => expect(input('Contraseña actual')).toHaveValue(''));
    expect(input('Contraseña nueva')).toHaveValue('');
    expect(toast.showSuccess).toHaveBeenCalledWith('Cambiaste tu contraseña. Cerramos tus otras sesiones.');
  });

  it('shows a wrong current password inline and does not sign the user out', async () => {
    const user = userEvent.setup();
    const oldToken = token('old');
    authStore.getState().login(oldToken, 'a@t.com', true);
    server.use(http.post(`${API}/cuenta/password`, () => HttpResponse.json({ code: 'PASSWORD_ACTUAL_INCORRECTA', message: 'x' }, { status: 400 })));
    renderWithProviders(<AccountPasswordForm />);
    await fill(user, 'mala', 'nueva123');
    expect(await screen.findByText('La contraseña actual no es correcta.')).toBeInTheDocument();
    expect(input('Contraseña actual')).toHaveAttribute('aria-invalid', 'true');
    expect(authStore.getState().isAuthenticated).toBe(true);
    expect(authStore.getState().token).toBe(oldToken);
    expect(toast.showError).not.toHaveBeenCalled();
  });

  it('validates the new password before sending: minimum, 72 bytes and confirmation', async () => {
    const user = userEvent.setup();
    let called = false;
    server.use(http.post(`${API}/cuenta/password`, () => { called = true; return HttpResponse.json({}); }));
    renderWithProviders(<AccountPasswordForm />);
    await fill(user, 'vieja123', '123');
    expect(await screen.findByText('Mínimo 6 caracteres')).toBeInTheDocument();
    await user.clear(input('Contraseña nueva'));
    await user.clear(input('Repetí la contraseña nueva'));
    await user.type(input('Contraseña nueva'), 'ñ'.repeat(40));
    await user.type(input('Repetí la contraseña nueva'), 'ñ'.repeat(40));
    await user.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
    expect(await screen.findByText('Usá hasta 72 caracteres sin acentos ni emojis.')).toBeInTheDocument();
    await user.clear(input('Contraseña nueva'));
    await user.clear(input('Repetí la contraseña nueva'));
    await user.type(input('Contraseña nueva'), 'nueva123');
    await user.type(input('Repetí la contraseña nueva'), 'otra1234');
    await user.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
    expect(await screen.findByText('Las contraseñas no coinciden')).toBeInTheDocument();
    expect(called).toBe(false);
  });

  it('requires the current password', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AccountPasswordForm />);
    await user.type(input('Contraseña nueva'), 'nueva123');
    await user.type(input('Repetí la contraseña nueva'), 'nueva123');
    await user.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
    expect(await screen.findByText('Ingresá tu contraseña actual')).toBeInTheDocument();
  });

  it('offers a password link by email to an account that signs in with Google', async () => {
    const user = userEvent.setup();
    let body: unknown;
    server.use(http.post(`${API}/auth/password/olvide`, async ({ request }) => { body = await request.json(); return new HttpResponse(null, { status: 200 }); }));
    renderWithProviders(<AccountPasswordForm googleOnly email="ana@gmail.com" />);
    expect(screen.getByText('Entrás con Google. Si querés también una contraseña, te mandamos un link por email.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Contraseña actual', { selector: 'input' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Mandame el link' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Te mandamos el link a ana@gmail.com');
    expect(body).toEqual({ email: 'ana@gmail.com' });
  });
});
