import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API, server } from '../../test/server';

const toast = vi.hoisted(() => ({ showSuccess: vi.fn(), showError: vi.fn() }));
vi.mock('../../utils/toast', async (original) => ({ ...await original<typeof import('../../utils/toast')>(), ...toast }));

import { useCreateUsuarioMutation, useReenviarInvitacionMutation, useUpdateUsuarioMutation } from './usuarios.mutations';

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>{children}</QueryClientProvider>
);

describe('useUpdateUsuarioMutation', () => {
  beforeEach(() => { toast.showSuccess.mockClear(); toast.showError.mockClear(); });

  it.each([
    [false, 'Juan desactivado'],
    [true, 'Juan activado'],
  ])('announces the person and the direction (active=%s)', async (active, message) => {
    server.use(http.patch(`${API}/usuarios/2`, () => HttpResponse.json({ id: 2, username: 'Juan', email: 'j@t.com', role: 'USER', active })));
    const { result } = renderHook(() => useUpdateUsuarioMutation(), { wrapper });
    act(() => result.current.mutate({ id: 2, active }));
    await waitFor(() => expect(toast.showSuccess).toHaveBeenCalledWith(message));
  });
});

describe('useUpdateUsuarioMutation edits', () => {
  beforeEach(() => { toast.showSuccess.mockClear(); toast.showError.mockClear(); });

  it('says the name was saved when only the name changes', async () => {
    server.use(http.patch(`${API}/usuarios/2`, () => HttpResponse.json({ id: 2, username: 'Juana', email: 'j@t.com', role: 'USER', active: true })));
    const { result } = renderHook(() => useUpdateUsuarioMutation(), { wrapper });
    act(() => result.current.mutate({ id: 2, username: 'Juana' }));
    await waitFor(() => expect(toast.showSuccess).toHaveBeenCalledWith('Guardamos el nombre de Juana'));
  });

  it('says the invitation was sent again when the email is corrected', async () => {
    server.use(http.patch(`${API}/usuarios/2`, () => HttpResponse.json({ id: 2, username: 'Juan', email: 'nuevo@t.com', role: 'USER', active: true })));
    const { result } = renderHook(() => useUpdateUsuarioMutation(), { wrapper });
    act(() => result.current.mutate({ id: 2, email: 'nuevo@t.com' }));
    await waitFor(() => expect(toast.showSuccess).toHaveBeenCalledWith('Corregimos el email y le mandamos la invitación a nuevo@t.com'));
  });

  it.each(['EMAIL_EN_USO', 'EMAIL_NO_EDITABLE'])('leaves %s to the form instead of a toast', async (code) => {
    server.use(http.patch(`${API}/usuarios/2`, () => HttpResponse.json({ code, message: 'x' }, { status: 409 })));
    const { result } = renderHook(() => useUpdateUsuarioMutation(), { wrapper });
    act(() => result.current.mutate({ id: 2, email: 'x@t.com' }));
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(toast.showError).not.toHaveBeenCalled();
  });
});

describe('useCreateUsuarioMutation', () => {
  beforeEach(() => { toast.showSuccess.mockClear(); toast.showError.mockClear(); });

  it('sends only name and email and says the invitation went out', async () => {
    let body: Record<string, unknown> | undefined;
    server.use(http.post(`${API}/usuarios`, async ({ request }) => {
      body = (await request.json()) as Record<string, unknown>;
      return HttpResponse.json({ id: 5, role: 'USER', active: true, emailVerificado: false, ...body }, { status: 201 });
    }));
    const { result } = renderHook(() => useCreateUsuarioMutation(), { wrapper });
    act(() => result.current.mutate({ username: 'Juan', email: 'j@t.com' }));
    await waitFor(() => expect(toast.showSuccess).toHaveBeenCalledWith('Le mandamos la invitación a j@t.com'));
    expect(body).toEqual({ username: 'Juan', email: 'j@t.com' });
  });
});

describe('useReenviarInvitacionMutation', () => {
  beforeEach(() => { toast.showSuccess.mockClear(); toast.showError.mockClear(); });

  it('posts to the invitation endpoint and confirms', async () => {
    let called = false;
    server.use(http.post(`${API}/usuarios/2/invitacion`, () => { called = true; return new HttpResponse(null, { status: 200 }); }));
    const { result } = renderHook(() => useReenviarInvitacionMutation(), { wrapper });
    act(() => result.current.mutate({ id: 2, email: 'j@t.com' }));
    await waitFor(() => expect(toast.showSuccess).toHaveBeenCalledWith('Le mandamos la invitación de nuevo a j@t.com'));
    expect(called).toBe(true);
  });

  it('shows the friendly message of USUARIO_INACTIVO', async () => {
    server.use(http.post(`${API}/usuarios/2/invitacion`, () => HttpResponse.json({ code: 'USUARIO_INACTIVO', message: 'raw' }, { status: 409 })));
    const { result } = renderHook(() => useReenviarInvitacionMutation(), { wrapper });
    act(() => result.current.mutate({ id: 2, email: 'j@t.com' }));
    await waitFor(() => expect(toast.showError).toHaveBeenCalled());
    expect(toast.showError.mock.calls[0][0]).toMatch(/Activalo primero/);
  });
});
