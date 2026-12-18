import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API, server } from '../../test/server';

const toast = vi.hoisted(() => ({ showSuccess: vi.fn(), showError: vi.fn() }));
vi.mock('../../utils/toast', async (original) => ({ ...await original<typeof import('../../utils/toast')>(), ...toast }));

import { useUpdateUsuarioMutation } from './usuarios.mutations';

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
