import { act, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SessionKeeper } from './SessionKeeper';
import { authStore } from '../store/auth.store';
import { clearLoginHandoff, peekLoginHandoff } from '../store/loginHandoff';
import { queryClient } from '../api/queryClient';
import { noteTokenReceipt, resetServerClock } from '../utils/serverClock';
import type { RefreshOutcome } from '../api/sessionRefresh';

const refreshMock = vi.hoisted(() => vi.fn());
vi.mock('../api/sessionRefresh', () => ({ refreshSession: refreshMock }));

const START = new Date('2026-03-01T12:00:00Z');
const MIN = 60_000;
const b64url = (o: object) => btoa(JSON.stringify(o)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
/** Token issued `ageMs` ago that expires `lifetimeMs` after its issue instant. */
const tokenOf = (lifetimeMs: number, ageMs = 0, extra: object = {}) => {
  const iat = Math.floor((Date.now() - ageMs) / 1000);
  return `${b64url({ alg: 'HS256' })}.${b64url({
    sid: 'sid-1', auth_time: iat, iat, exp: iat + Math.floor(lifetimeMs / 1000), sub: 'a@a.com', tallerId: 1, ...extra,
  })}.firma`;
};

/** What the real refreshSession does on success: rotate the token inside the same session. */
const renewWith = (token: string): Promise<RefreshOutcome> => {
  authStore.getState().renewSession(token, 'a@a.com', true);
  return Promise.resolve('renewed');
};

const mount = () => {
  const router = createMemoryRouter([
    { path: '/', element: <><SessionKeeper /><h1>Taller</h1></> },
    { path: '/login', element: <><SessionKeeper /><h1>Pantalla de login</h1></> },
  ], { initialEntries: ['/'] });
  render(<RouterProvider router={router} />);
  return router;
};
const advance = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const tap = () => act(() => { window.dispatchEvent(new Event('pointerdown')); });

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: false });
  vi.setSystemTime(START);
  refreshMock.mockReset();
  clearLoginHandoff();
  resetServerClock();
  localStorage.clear();
  // The test RouterProvider is not the DOM one, so flushSync only logs a warning.
  const warn = console.warn.bind(console);
  vi.spyOn(console, 'warn').mockImplementation((...args) => { if (!String(args[0]).includes('flushSync')) warn(...args); });
  authStore.getState().logout();
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe('SessionKeeper — renovación por actividad', () => {
  it('no renueva si el token es reciente y renueva al pasar los 60 s', async () => {
    authStore.getState().login(tokenOf(30 * MIN), 'a@a.com');
    refreshMock.mockImplementation(() => renewWith(tokenOf(30 * MIN)));
    mount();
    tap();
    expect(refreshMock).not.toHaveBeenCalled();

    await advance(61_000);
    tap();
    expect(refreshMock).toHaveBeenCalledTimes(1);
  });

  it('renueva sin purgar cachés y deja el token nuevo en el store', async () => {
    const first = tokenOf(30 * MIN);
    authStore.getState().login(first, 'a@a.com');
    queryClient.setQueryData(['clientes'], [{ id: 1 }]);
    await advance(70_000);
    const next = tokenOf(30 * MIN);
    refreshMock.mockImplementation(() => renewWith(next));
    mount();
    tap();
    expect(authStore.getState().token).toBe(next);
    expect(next).not.toBe(first);
    expect(queryClient.getQueryData(['clientes'])).toEqual([{ id: 1 }]);
  });

  it('cada tipo de entrada de usuario cuenta como actividad', async () => {
    authStore.getState().login(tokenOf(30 * MIN, 5 * MIN), 'a@a.com');
    refreshMock.mockResolvedValue('unavailable');
    mount();
    for (const name of ['pointerdown', 'keydown', 'touchstart', 'wheel']) {
      refreshMock.mockClear();
      await advance(11_000); // past the post-failure backoff
      act(() => { window.dispatchEvent(new Event(name)); });
      expect(refreshMock, name).toHaveBeenCalledTimes(1);
    }
  });

  it('al volver visible la pestaña cuenta como actividad', async () => {
    authStore.getState().login(tokenOf(30 * MIN, 5 * MIN), 'a@a.com');
    refreshMock.mockImplementation(() => renewWith(tokenOf(30 * MIN)));
    mount();
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    expect(refreshMock).toHaveBeenCalledTimes(1);
  });

  it('un error de red conserva el token y reintenta recién en una actividad posterior', async () => {
    const token = tokenOf(30 * MIN, 5 * MIN);
    authStore.getState().login(token, 'a@a.com');
    refreshMock.mockResolvedValue('unavailable');
    mount();
    tap();
    await act(async () => { await Promise.resolve(); });
    tap();
    expect(refreshMock).toHaveBeenCalledTimes(1);
    expect(authStore.getState()).toMatchObject({ token, isAuthenticated: true });

    await advance(11_000);
    tap();
    expect(refreshMock).toHaveBeenCalledTimes(2);
    expect(authStore.getState().isAuthenticated).toBe(true);
  });

  it('un rechazo del refresh cierra la sesión con el aviso de inactividad si exp no estaba topada', async () => {
    authStore.getState().login(tokenOf(30 * MIN, 5 * MIN), 'a@a.com');
    refreshMock.mockResolvedValue('ended');
    const router = mount();
    tap();
    await act(async () => { await Promise.resolve(); });
    expect(authStore.getState().isAuthenticated).toBe(false);
    expect(router.state.location.pathname).toBe('/login');
    expect(router.state.location.state).toEqual({ sessionExpired: 'idle' });
    expect(peekLoginHandoff()).toEqual({ sessionExpired: 'idle' });
  });

  it('si la última renovación no movió exp (tope absoluto), el rechazo avisa "venció"', async () => {
    const capExp = Math.floor(Date.now() / 1000) + 10 * 60;
    authStore.getState().login(tokenOf(10 * MIN, 0, { exp: capExp }), 'a@a.com');
    const router = mount();
    await advance(61_000);
    refreshMock.mockImplementationOnce(() => renewWith(tokenOf(10 * MIN, 0, { exp: capExp })));
    tap();
    await advance(61_000);
    refreshMock.mockResolvedValueOnce('ended');
    tap();
    await act(async () => { await Promise.resolve(); });
    expect(authStore.getState().isAuthenticated).toBe(false);
    expect(router.state.location.state).toEqual({ sessionExpired: 'max' });
  });

  it('un token sin sid/auth_time no se gestiona', () => {
    authStore.setState({ token: 'opaco', email: 'a@a.com', isAuthenticated: true });
    mount();
    tap();
    expect(refreshMock).not.toHaveBeenCalled();
  });
});

describe('SessionKeeper — aviso e inactividad', () => {
  it('avisa 2 minutos antes del vencimiento y "Seguir conectado" renueva', async () => {
    authStore.getState().login(tokenOf(30 * MIN), 'a@a.com');
    mount();
    await advance(27 * MIN);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await advance(MIN + 100);
    const dialog = screen.getByRole('dialog', { name: 'Tu sesión está por cerrarse por inactividad.' });
    expect(dialog).toBeVisible();

    const next = tokenOf(30 * MIN);
    refreshMock.mockImplementation(() => renewWith(next));
    await act(async () => { screen.getByRole('button', { name: 'Seguir conectado' }).click(); });
    expect(refreshMock).toHaveBeenCalledTimes(1);
    expect(authStore.getState().token).toBe(next);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    // Nothing closes the session at the old expiry any more.
    await advance(3 * MIN);
    expect(authStore.getState().isAuthenticated).toBe(true);
  });

  it('si la renovación falla por red mantiene el diálogo y lo explica', async () => {
    authStore.getState().login(tokenOf(30 * MIN), 'a@a.com');
    mount();
    await advance(29 * MIN);
    refreshMock.mockResolvedValue('unavailable');
    await act(async () => { screen.getByRole('button', { name: 'Seguir conectado' }).click(); });
    expect(screen.getByRole('alert')).toHaveTextContent('No pudimos renovar tu sesión');
    expect(screen.getByRole('dialog')).toBeVisible();
    expect(authStore.getState().isAuthenticated).toBe(true);
  });

  it('sin actividad cierra la sesión al vencer y muestra el motivo en /login', async () => {
    authStore.getState().login(tokenOf(30 * MIN), 'a@a.com');
    const router = mount();
    await advance(30 * MIN + 100);
    expect(authStore.getState()).toMatchObject({ token: null, isAuthenticated: false });
    expect(router.state.location.pathname).toBe('/login');
    expect(router.state.location.state).toEqual({ sessionExpired: 'idle' });
    expect(peekLoginHandoff()).toEqual({ sessionExpired: 'idle' });
    expect(screen.getByRole('heading', { name: 'Pantalla de login' })).toBeVisible();
    expect(refreshMock).not.toHaveBeenCalled();
  });

  it('el vencimiento de un token topado por el máximo avisa "venció"', async () => {
    const capExp = Math.floor(Date.now() / 1000) + 5 * 60;
    authStore.getState().login(tokenOf(30 * MIN, 0, { exp: capExp }), 'a@a.com');
    const router = mount();
    act(() => authStore.getState().renewSession(tokenOf(30 * MIN, 0, { exp: capExp, iat: Math.floor(Date.now() / 1000) + 1 }), 'a@a.com'));
    await advance(5 * MIN + 100);
    expect(router.state.location.state).toEqual({ sessionExpired: 'max' });
  });

  it('una laptop dormida cierra la sesión al despertar aunque no corriera el timer', () => {
    authStore.getState().login(tokenOf(30 * MIN), 'a@a.com');
    const router = mount();
    act(() => { vi.setSystemTime(new Date(START.getTime() + 3 * 60 * MIN)); });
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    expect(authStore.getState().isAuthenticated).toBe(false);
    expect(router.state.location.state).toEqual({ sessionExpired: 'idle' });
  });

  it('un token corto (<= 4 min) no muestra aviso pero igual vence', async () => {
    authStore.getState().login(tokenOf(3 * MIN), 'a@a.com');
    mount();
    await advance(2.5 * MIN);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await advance(MIN);
    expect(authStore.getState().isAuthenticated).toBe(false);
  });

  it('Seguir conectado recibe el foco inicial', async () => {
    authStore.getState().login(tokenOf(30 * MIN), 'a@a.com');
    mount();
    await advance(29 * MIN);
    expect(screen.getByRole('button', { name: 'Seguir conectado' })).toHaveFocus();
  });
});

describe('SessionKeeper — vencimientos lejanos', () => {
  it('un exp a más de 24,8 días no desborda el timer ni cierra la sesión', async () => {
    authStore.getState().login(tokenOf(40 * 24 * 60 * MIN), 'a@a.com');
    mount();
    await advance(5 * MIN);
    expect(authStore.getState().isAuthenticated).toBe(true);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('SessionKeeper — reloj del dispositivo desfasado', () => {
  it('un reloj 10 minutos adelantado no cierra la sesión antes de tiempo', async () => {
    // Server time is START; the device believes it is 10 minutes later.
    const serverIat = Math.floor(START.getTime() / 1000);
    vi.setSystemTime(new Date(START.getTime() + 10 * MIN));
    const token = `${b64url({ alg: 'HS256' })}.${b64url({
      sid: 'sid-1', auth_time: serverIat, iat: serverIat, exp: serverIat + 30 * 60, sub: 'a@a.com', tallerId: 1,
    })}.firma`;
    noteTokenReceipt(token);
    authStore.getState().login(token, 'a@a.com');
    mount();
    await advance(20 * MIN);
    expect(authStore.getState().isAuthenticated).toBe(true);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await advance(8 * MIN + 100);
    expect(screen.getByRole('dialog')).toBeVisible();
    await advance(2 * MIN);
    expect(authStore.getState().isAuthenticated).toBe(false);
  });

  it('un reloj atrasado no deja la sesión abierta más allá del vencimiento del servidor', async () => {
    const serverIat = Math.floor(START.getTime() / 1000);
    vi.setSystemTime(new Date(START.getTime() - 10 * MIN));
    const token = `${b64url({ alg: 'HS256' })}.${b64url({
      sid: 'sid-1', auth_time: serverIat, iat: serverIat, exp: serverIat + 30 * 60, sub: 'a@a.com', tallerId: 1,
    })}.firma`;
    noteTokenReceipt(token);
    authStore.getState().login(token, 'a@a.com');
    mount();
    await advance(30 * MIN + 100);
    expect(authStore.getState().isAuthenticated).toBe(false);
  });

  it('el umbral de 60 s para renovar se mide contra la hora del servidor', async () => {
    const serverIat = Math.floor(START.getTime() / 1000);
    vi.setSystemTime(new Date(START.getTime() + 10 * MIN));
    const token = `${b64url({ alg: 'HS256' })}.${b64url({
      sid: 'sid-1', auth_time: serverIat, iat: serverIat, exp: serverIat + 30 * 60, sub: 'a@a.com', tallerId: 1,
    })}.firma`;
    noteTokenReceipt(token);
    authStore.getState().login(token, 'a@a.com');
    refreshMock.mockResolvedValue('unavailable');
    mount();
    tap();
    expect(refreshMock).not.toHaveBeenCalled();
    await advance(61_000);
    tap();
    expect(refreshMock).toHaveBeenCalledTimes(1);
  });
});

describe('SessionKeeper — otras pestañas', () => {
  it('una renovación en otra pestaña reprograma el vencimiento de ésta', async () => {
    authStore.getState().login(tokenOf(30 * MIN), 'a@a.com');
    mount();
    await advance(20 * MIN);
    const renewed = tokenOf(30 * MIN);
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', {
        key: 'ordenfix-auth',
        newValue: JSON.stringify({ state: { token: renewed, email: 'a@a.com', emailVerificado: true, isAuthenticated: true }, version: 0 }),
      }));
    });
    expect(authStore.getState().token).toBe(renewed);
    await advance(15 * MIN);
    expect(authStore.getState().isAuthenticated).toBe(true);
  });
});
