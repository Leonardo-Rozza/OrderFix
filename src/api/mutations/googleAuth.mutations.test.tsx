import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authStore } from '../../store/auth.store';
import { API, server } from '../../test/server';
import { showError } from '../../utils/toast';
import { useGoogleAuthMutation } from './googleAuth.mutations';
import { resetGoogleAuthAvailabilityForTests, useGoogleAuthEnabled } from '../../features/google-auth/availability';

vi.mock('../../utils/toast', async (orig) => ({ ...await orig<typeof import('../../utils/toast')>(), showError: vi.fn(), showSuccess: vi.fn() }));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>{children}</QueryClientProvider>
);
beforeEach(() => {
  vi.mocked(showError).mockClear();
  vi.stubEnv('VITE_GOOGLE_AUTH_ENABLED', 'true');
  resetGoogleAuthAvailabilityForTests();
  authStore.getState().logout();
  authStore.getState().login('bearer-anterior', 'anterior@taller.com');
});

describe('useGoogleAuthMutation', () => {
  it('posts only the access token and never sends the previous Bearer', async () => {
    let seen: { body: unknown; auth: string | null } | null = null;
    server.use(http.post(`${API}/auth/google`, async ({ request }) => {
      seen = { body: await request.json(), auth: request.headers.get('authorization') };
      return HttpResponse.json({ estado: 'REGISTRO_PENDIENTE', email: 'nuevo@gmail.com', nombreSugerido: 'Nora' });
    }));
    const { result } = renderHook(() => useGoogleAuthMutation(), { wrapper });
    let response;
    await act(async () => { response = await result.current.mutateAsync({ accessToken: 'tok' }); });
    expect(response).toEqual({ estado: 'REGISTRO_PENDIENTE', email: 'nuevo@gmail.com', nombreSugerido: 'Nora' });
    expect(seen).toEqual({ body: { accessToken: 'tok' }, auth: null });
  });

  it.each(['GOOGLE_CREDENCIAL_INVALIDA', 'INVITACION_PENDIENTE', 'PLAN_FREE_SOLO_TITULAR', 'GOOGLE_NO_RESPONDE'])('leaves %s to the screen', async (code) => {
    server.use(http.post(`${API}/auth/google`, () => HttpResponse.json({ code }, { status: 403 })));
    const { result } = renderHook(() => useGoogleAuthMutation(), { wrapper });
    await act(async () => { await result.current.mutateAsync({ accessToken: 'tok' }).catch(() => undefined); });
    expect(showError).not.toHaveBeenCalled();
  });

  it('toasts unexpected failures', async () => {
    server.use(http.post(`${API}/auth/google`, () => HttpResponse.json({}, { status: 500 })));
    const { result } = renderHook(() => useGoogleAuthMutation(), { wrapper });
    await act(async () => { await result.current.mutateAsync({ accessToken: 'tok' }).catch(() => undefined); });
    expect(showError).toHaveBeenCalledTimes(1);
  });

  it('hides the Google button for good when the API answers 404', async () => {
    server.use(http.post(`${API}/auth/google`, () => new HttpResponse(null, { status: 404 })));
    const mutation = renderHook(() => useGoogleAuthMutation(), { wrapper });
    const enabled = renderHook(() => useGoogleAuthEnabled());
    expect(enabled.result.current).toBe(true);
    await act(async () => { await mutation.result.current.mutateAsync({ accessToken: 'tok' }).catch(() => undefined); });
    expect(enabled.result.current).toBe(false);
    expect(showError).not.toHaveBeenCalled();
  });
});
