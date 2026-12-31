import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authStore } from '../../store/auth.store';
import { API, server } from '../../test/server';

const toast = vi.hoisted(() => ({ showSuccess: vi.fn(), showError: vi.fn() }));
vi.mock('../../utils/toast', async (original) => ({ ...await original<typeof import('../../utils/toast')>(), ...toast }));

import { useCambiarPasswordMutation, useUpdateNombrePerfilMutation, useUpdateNombreTallerMutation } from './cuenta.mutations';

const fakeToken = (sid: string) => {
  const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '');
  const now = Math.floor(Date.now() / 1000);
  return `${b64({ alg: 'none' })}.${b64({ sub: 'a@t.com', role: 'ROLE_ADMIN', sid, auth_time: now, iat: now, exp: now + 3600 })}.sig`;
};

const makeWrapper = (client: QueryClient) => ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);
const newClient = () => new QueryClient({ defaultOptions: { mutations: { retry: false } } });

beforeEach(() => {
  toast.showSuccess.mockClear();
  toast.showError.mockClear();
  authStore.getState().logout();
});

describe('useUpdateNombrePerfilMutation', () => {
  it('patches the profile name, refreshes the profile queries and confirms', async () => {
    let body: unknown;
    server.use(http.patch(`${API}/perfil`, async ({ request }) => {
      body = await request.json();
      return HttpResponse.json({});
    }));
    const client = newClient();
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    const { result } = renderHook(() => useUpdateNombrePerfilMutation(), { wrapper: makeWrapper(client) });
    act(() => result.current.mutate('Ana Nueva'));
    await waitFor(() => expect(toast.showSuccess).toHaveBeenCalledWith('Guardamos tu nombre'));
    expect(body).toEqual({ username: 'Ana Nueva' });
    const keys = invalidate.mock.calls.map(([filter]) => (filter as { queryKey: unknown[] }).queryKey[0]);
    expect(keys).toEqual(expect.arrayContaining(['perfil', 'account-session', 'usuarios']));
  });
});

describe('useUpdateNombreTallerMutation', () => {
  it('renames the workshop and refreshes everything that shows its name', async () => {
    let body: unknown;
    server.use(http.patch(`${API}/taller/nombre`, async ({ request }) => {
      body = await request.json();
      return HttpResponse.json({});
    }));
    const client = newClient();
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    const { result } = renderHook(() => useUpdateNombreTallerMutation(), { wrapper: makeWrapper(client) });
    act(() => result.current.mutate('Taller Nuevo'));
    await waitFor(() => expect(toast.showSuccess).toHaveBeenCalledWith('Guardamos el nombre del taller'));
    expect(body).toEqual({ nombre: 'Taller Nuevo' });
    const keys = invalidate.mock.calls.map(([filter]) => (filter as { queryKey: unknown[] }).queryKey[0]);
    expect(keys).toEqual(expect.arrayContaining(['perfil', 'account-session', 'recibo']));
  });
});

describe('useCambiarPasswordMutation', () => {
  it('replaces the stored token with the fresh session and keeps the user signed in', async () => {
    const oldToken = fakeToken('old');
    const newToken = fakeToken('new');
    authStore.getState().login(oldToken, 'a@t.com', true);
    let body: unknown;
    server.use(http.post(`${API}/cuenta/password`, async ({ request }) => {
      body = await request.json();
      return HttpResponse.json({ token: newToken, type: 'Bearer', email: 'a@t.com', emailVerificado: true });
    }));
    const { result } = renderHook(() => useCambiarPasswordMutation(), { wrapper: makeWrapper(newClient()) });
    await act(async () => { await result.current.mutateAsync({ passwordActual: 'vieja123', nuevaPassword: 'nueva123' }); });
    expect(body).toEqual({ passwordActual: 'vieja123', nuevaPassword: 'nueva123' });
    expect(authStore.getState().token).toBe(newToken);
    expect(authStore.getState().isAuthenticated).toBe(true);
    expect(toast.showSuccess).toHaveBeenCalledWith('Cambiaste tu contraseña. Cerramos tus otras sesiones.');
  });

  it('PASSWORD_ACTUAL_INCORRECTA is shown inline: no toast and the session stays', async () => {
    const oldToken = fakeToken('old');
    authStore.getState().login(oldToken, 'a@t.com', true);
    server.use(http.post(`${API}/cuenta/password`, () => HttpResponse.json({ code: 'PASSWORD_ACTUAL_INCORRECTA', message: 'x' }, { status: 400 })));
    const { result } = renderHook(() => useCambiarPasswordMutation(), { wrapper: makeWrapper(newClient()) });
    await act(async () => {
      await result.current.mutateAsync({ passwordActual: 'mala', nuevaPassword: 'nueva123' }).catch(() => undefined);
    });
    expect(toast.showError).not.toHaveBeenCalled();
    expect(authStore.getState().token).toBe(oldToken);
    expect(authStore.getState().isAuthenticated).toBe(true);
  });
});
