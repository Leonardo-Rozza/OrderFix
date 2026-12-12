import { chargeAccount, chargeGeneration, prepareCharge, readPendingCharge } from '../utils/pendingCharge';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { authStore, isChargeSessionCurrent, startCrossTabSync, useAuth } from './auth.store';
import { captureSubscriptionSession, isSubscriptionSessionCurrent } from '../api/subscriptionSession';
import { queryClient } from '../api/queryClient';

const b64url = (o: object) => btoa(JSON.stringify(o)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
const makeToken = (role: string, tallerId = 1) =>
  `${b64url({ alg: 'HS256' })}.${b64url({ sid: 'test-session', auth_time: 1, iat: 1, sub: 'a@a.com', role, tallerId, exp: Math.floor(Date.now() / 1000) + 3600 })}.firma`;

beforeEach(() => {
  authStore.getState().logout();
});

describe('useAuth — derivación de rol', () => {
  it('isAdmin true para ROLE_ADMIN', () => {
    authStore.getState().login(makeToken('ROLE_ADMIN'), 'a@a.com');
    const { result } = renderHook(() => useAuth());
    expect(result.current.isAdmin).toBe(true);
    expect(result.current.role).toBe('ADMIN');
  });

  it('isAdmin false para ROLE_USER', () => {
    authStore.getState().login(makeToken('ROLE_USER'), 'a@a.com');
    const { result } = renderHook(() => useAuth());
    expect(result.current.isAdmin).toBe(false);
    expect(result.current.role).toBe('USER');
  });

  it('no eleva roles desconocidos que contienen la palabra ADMIN', () => {
    authStore.getState().login(makeToken('ROLE_NOT_ADMIN'), 'a@a.com');
    const { result } = renderHook(() => useAuth());
    expect(result.current.isAdmin).toBe(false);
    expect(result.current.role).toBeNull();
  });

  it('isAdmin false sin sesión', () => {
    const { result } = renderHook(() => useAuth());
    expect(result.current.isAdmin).toBe(false);
    expect(result.current.role).toBeNull();
  });
});

describe('authStore — aislamiento de caché por identidad', () => {
  it('purga los datos tenant-scoped al cerrar sesión', () => {
    authStore.getState().login(makeToken('ROLE_ADMIN'), 'a@a.com');
    queryClient.setQueryData(['clientes'], [{ id: 1, nombre: 'Cliente del taller A' }]);
    queryClient.setQueryData(['perfil'], { usuario: { id: 1 }, taller: { id: 1 } });

    authStore.getState().logout();

    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
  });

  it('purga la caché antes de reemplazar una identidad por otra', () => {
    authStore.getState().login(makeToken('ROLE_ADMIN'), 'admin@taller-a.com');
    queryClient.setQueryData(['reparaciones'], [{ id: 99, taller: 'A' }]);

    authStore.getState().login(makeToken('ROLE_USER'), 'empleado@taller-b.com');

    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
  });

  it('conserva la caché al renovar la sesión de la misma identidad', () => {
    authStore.getState().login(makeToken('ROLE_ADMIN'), 'admin@taller.com');
    queryClient.setQueryData(['dashboard'], { reparaciones: 4 });

    authStore.getState().login(makeToken('ROLE_ADMIN'), 'admin@taller.com');

    expect(queryClient.getQueryData(['dashboard'])).toEqual({ reparaciones: 4 });
  });

  it('purga la caché si el mismo email cambia de tenant', () => {
    authStore.getState().login(makeToken('ROLE_ADMIN', 1), 'admin@taller.com');
    queryClient.setQueryData(['perfil'], { usuario: { id: 1 }, taller: { id: 1 } });

    authStore.getState().login(makeToken('ROLE_ADMIN', 2), 'admin@taller.com');

    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
  });

  it('purga el perfil si la misma cuenta cambia de rol', () => {
    authStore.getState().login(makeToken('ROLE_ADMIN', 1), 'admin@taller.com');
    queryClient.setQueryData(['perfil'], { usuario: { id: 1 }, taller: { id: 1 } });

    authStore.getState().login(makeToken('ROLE_USER', 1), 'admin@taller.com');

    expect(queryClient.getQueryState(['perfil'])).toBeUndefined();
  });

  it('purga el perfil si cambia el email de la sesión', () => {
    authStore.getState().login(makeToken('ROLE_ADMIN', 1), 'admin@taller.com');
    queryClient.setQueryData(['perfil'], { usuario: { id: 1 }, taller: { id: 1 } });

    authStore.getState().login(makeToken('ROLE_ADMIN', 1), 'otro@taller.com');

    expect(queryClient.getQueryState(['perfil'])).toBeUndefined();
  });
});

describe('authStore — recuperación de cobros', () => {
  it('preserves the exact pending operation and cache when the same account renews after expiry', () => {
    const now = 2_000_000_000_000;
    const clock = vi.spyOn(Date, 'now').mockReturnValue(now);
    const token = makeToken('ROLE_ADMIN');
    authStore.getState().login(token, 'a@a.com');
    const account = chargeAccount(token, true)!;
    const generation = chargeGeneration();
    const saved = prepareCharge(account, 9, { monto: 500, metodo: 'EFECTIVO', referencia: 'OP-1' });
    const storageKey = sessionStorage.key(0)!;
    const serialized = sessionStorage.getItem(storageKey);
    queryClient.setQueryData(['dashboard'], { reparaciones: 4 });

    clock.mockReturnValue(now + 3_600_000);
    const renewedToken = makeToken('ROLE_ADMIN');
    expect(renewedToken).not.toBe(token);
    authStore.getState().login(renewedToken, 'a@a.com');

    expect(readPendingCharge(account, 9)).toEqual(saved);
    expect(sessionStorage.getItem(storageKey)).toBe(serialized);
    expect(chargeGeneration()).toBe(generation);
    expect(isChargeSessionCurrent({ account, generation })).toBe(true);
    expect(queryClient.getQueryData(['dashboard'])).toEqual({ reparaciones: 4 });
    expect(authStore.getState().token).toBe(renewedToken);
  });

  it('keeps captured session identity across expiry but invalidates it after logout and login', () => {
    const now = 2_000_000_000_000;
    const clock = vi.spyOn(Date, 'now').mockReturnValue(now);
    const token = makeToken('ROLE_ADMIN');
    authStore.getState().login(token, 'a@a.com');
    const session = { account: chargeAccount(token, true)!, generation: chargeGeneration() };

    clock.mockReturnValue(now + 3_600_000);
    expect(chargeAccount(token, true)).toBeNull();
    expect(isChargeSessionCurrent(session)).toBe(true);

    authStore.getState().logout();
    authStore.getState().login(makeToken('ROLE_ADMIN'), 'a@a.com');
    expect(isChargeSessionCurrent(session)).toBe(false);
  });

  it('conserva el intento durante la rehidratación inicial de una sesión válida', async () => {
    const token = makeToken('ROLE_ADMIN');
    authStore.getState().login(token, 'a@a.com');
    const account = chargeAccount(token, true)!;
    const saved = prepareCharge(account, 9, { monto: 500, metodo: 'EFECTIVO' });
    const persisted = localStorage.getItem('ordenfix-auth')!;
    authStore.setState({ token: null, email: null, isAuthenticated: false });
    localStorage.setItem('ordenfix-auth', persisted);
    await authStore.persist.rehydrate();
    expect(readPendingCharge(account, 9)).toEqual(saved);
  });

  it('still logs out and purges recovery when an expired session is rehydrated', async () => {
    const now = 2_000_000_000_000;
    const clock = vi.spyOn(Date, 'now').mockReturnValue(now);
    const token = makeToken('ROLE_ADMIN');
    authStore.getState().login(token, 'a@a.com');
    const account = chargeAccount(token, true)!;
    const generation = chargeGeneration();
    prepareCharge(account, 9, { monto: 500, metodo: 'EFECTIVO' });
    const persisted = localStorage.getItem('ordenfix-auth')!;
    authStore.setState({ token: null, email: null, isAuthenticated: false });
    localStorage.setItem('ordenfix-auth', persisted);

    clock.mockReturnValue(now + 3_600_000);
    await authStore.persist.rehydrate();

    expect(authStore.getState().isAuthenticated).toBe(false);
    expect(authStore.getState().token).toBeNull();
    expect(readPendingCharge(account, 9)).toBeNull();
    expect(chargeGeneration()).toBeGreaterThan(generation);
  });

  it.each(['logout', 'tenant', 'subject', 'role'])('purga sólo la recuperación de cobros al cambiar %s', (change) => {
    authStore.getState().login(makeToken('ROLE_ADMIN'), 'a@a.com');
    const account = chargeAccount(authStore.getState().token, true)!;
    prepareCharge(account, 9, { monto: 500, metodo: 'EFECTIVO' });
    sessionStorage.setItem('unrelated', 'keep');
    if (change === 'logout') authStore.getState().logout();
    if (change === 'tenant') authStore.getState().login(makeToken('ROLE_ADMIN', 2), 'a@a.com');
    if (change === 'role') authStore.getState().login(makeToken('ROLE_USER'), 'a@a.com');
    if (change === 'subject') {
      const token = `header.${b64url({ sid: 'test-session', auth_time: 1, iat: 1, sub: 'another@example.com', tallerId: 1, role: 'ROLE_ADMIN', exp: Date.now() / 1000 + 3600 })}.sig`;
      authStore.getState().login(token, 'a@a.com');
    }
    expect(readPendingCharge(account, 9)).toBeNull();
    expect(sessionStorage.getItem('unrelated')).toBe('keep');
  });

  it('renueva la misma identidad sin borrar la operación', () => {
    const token = makeToken('ROLE_ADMIN');
    authStore.getState().login(token, 'a@a.com');
    const account = chargeAccount(token, true)!;
    const saved = prepareCharge(account, 9, { monto: 500, metodo: 'EFECTIVO' });
    authStore.getState().login(token, 'a@a.com');
    expect(readPendingCharge(account, 9)).toEqual(saved);
  });
});

const tokenOf = (sid: string, iat: number, extra: object = {}) =>
  `${b64url({ alg: 'HS256' })}.${b64url({
    sid, auth_time: 1, iat, sub: 'a@a.com', role: 'ROLE_ADMIN', tallerId: 1, exp: Math.floor(Date.now() / 1000) + 3600, ...extra,
  })}.firma`;

describe('authStore — renovación de sesión', () => {
  it('cambia el token sin purgar cobros pendientes ni vaciar la caché', () => {
    const first = tokenOf('s1', 100);
    authStore.getState().login(first, 'a@a.com', true);
    const account = chargeAccount(first, true)!;
    const saved = prepareCharge(account, 9, { monto: 500, metodo: 'EFECTIVO' });
    const generation = chargeGeneration();
    const session = captureSubscriptionSession();
    queryClient.setQueryData(['clientes'], [{ id: 1 }]);

    const renewed = tokenOf('s1', 200);
    authStore.getState().renewSession(renewed, 'a@a.com', true);

    expect(authStore.getState()).toMatchObject({ token: renewed, email: 'a@a.com', emailVerificado: true, isAuthenticated: true });
    expect(chargeGeneration()).toBe(generation);
    expect(readPendingCharge(account, 9)).toEqual(saved);
    expect(queryClient.getQueryData(['clientes'])).toEqual([{ id: 1 }]);
    expect(isChargeSessionCurrent({ account, generation })).toBe(true);
    expect(isSubscriptionSessionCurrent(session)).toBe(true);
  });

  it('si el sid cambia se comporta como un login: cambia de cuenta y purga', () => {
    authStore.getState().login(tokenOf('s1', 100), 'a@a.com');
    queryClient.setQueryData(['clientes'], [{ id: 1 }]);
    const generation = chargeGeneration();
    authStore.getState().renewSession(tokenOf('s2', 100, { sub: 'b@b.com', tallerId: 2 }), 'b@b.com');
    expect(authStore.getState().email).toBe('b@b.com');
    expect(chargeGeneration()).toBeGreaterThan(generation);
    expect(queryClient.getQueryData(['clientes'])).toBeUndefined();
  });

  it('termina la sesión si ni la respuesta ni el store tienen email', () => {
    authStore.setState({ token: tokenOf('s1', 100), email: null, isAuthenticated: true });
    authStore.getState().renewSession(tokenOf('s1', 200));
    expect(authStore.getState()).toMatchObject({ token: null, isAuthenticated: false });
  });

  it('descarta al rehidratar un token sin sid o sin auth_time', async () => {
    const legacy = `${b64url({ alg: 'HS256' })}.${b64url({ sub: 'a@a.com', exp: Math.floor(Date.now() / 1000) + 3600 })}.firma`;
    localStorage.setItem('ordenfix-auth', JSON.stringify({ state: { token: legacy, email: 'a@a.com', emailVerificado: true, isAuthenticated: true }, version: 0 }));
    await authStore.persist.rehydrate();
    expect(authStore.getState()).toMatchObject({ token: null, isAuthenticated: false });
  });

  it('conserva al rehidratar un token con claims de sesión', async () => {
    const valid = tokenOf('s1', 100);
    localStorage.setItem('ordenfix-auth', JSON.stringify({ state: { token: valid, email: 'a@a.com', emailVerificado: true, isAuthenticated: true }, version: 0 }));
    await authStore.persist.rehydrate();
    expect(authStore.getState()).toMatchObject({ token: valid, isAuthenticated: true });
  });
});

describe('authStore — sincronización entre pestañas', () => {
  const persisted = (token: string | null) => JSON.stringify({
    state: { token, email: token ? 'a@a.com' : null, emailVerificado: true, isAuthenticated: !!token }, version: 0,
  });
  const emit = (newValue: string | null, key = 'ordenfix-auth') =>
    window.dispatchEvent(new StorageEvent('storage', { key, newValue }));
  let stop: () => void;
  beforeEach(() => { stop = startCrossTabSync(); });
  afterEach(() => stop());

  it('una renovación en otra pestaña actualiza el token sin purgar', () => {
    authStore.getState().login(tokenOf('s1', 100), 'a@a.com');
    queryClient.setQueryData(['clientes'], [{ id: 1 }]);
    const renewed = tokenOf('s1', 200, { exp: Math.floor(Date.now() / 1000) + 3700 });
    emit(persisted(renewed));
    expect(authStore.getState().token).toBe(renewed);
    expect(queryClient.getQueryData(['clientes'])).toEqual([{ id: 1 }]);
  });

  it('para la misma sesión nunca adopta un token con exp igual o anterior', () => {
    const current = tokenOf('s1', 300, { exp: Math.floor(Date.now() / 1000) + 3700 });
    authStore.getState().login(current, 'a@a.com');
    emit(persisted(tokenOf('s1', 200, { exp: Math.floor(Date.now() / 1000) + 3600 })));
    expect(authStore.getState().token).toBe(current);
    emit(persisted(tokenOf('s1', 250, { exp: Math.floor(Date.now() / 1000) + 3700 })));
    expect(authStore.getState().token).toBe(current);
  });

  it('un logout en otra pestaña cierra la sesión acá', () => {
    authStore.getState().login(tokenOf('s1', 100), 'a@a.com');
    emit(persisted(null));
    expect(authStore.getState()).toMatchObject({ token: null, isAuthenticated: false });
  });

  it('un login en otra pestaña abre la sesión acá', () => {
    const token = tokenOf('s9', 100);
    emit(persisted(token));
    expect(authStore.getState()).toMatchObject({ token, isAuthenticated: true });
  });

  it('ignora otras claves y valores corruptos o sin claims de sesión', () => {
    const token = tokenOf('s1', 100);
    authStore.getState().login(token, 'a@a.com');
    emit(persisted(tokenOf('s2', 100)), 'otra-clave');
    expect(authStore.getState().token).toBe(token);
    emit(persisted('opaco-sin-claims'));
    expect(authStore.getState().isAuthenticated).toBe(false);
  });
});

describe('authStore — vencimiento por hora del servidor', () => {
  afterEach(() => { localStorage.removeItem('ordenfix-clock-offset'); vi.resetModules(); vi.useRealTimers(); });

  it('con el reloj 40 min adelantado y el offset persistido, un token válido rehidratado no cierra la sesión', async () => {
    const serverNowMs = Date.now();
    const iat = Math.floor(serverNowMs / 1000);
    const valid = `${b64url({ alg: 'HS256' })}.${b64url({ sid: 's1', auth_time: iat, iat, exp: iat + 1800, sub: 'a@a.com', tallerId: 1 })}.firma`;
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(serverNowMs + 40 * 60_000);
    localStorage.setItem('ordenfix-clock-offset', String(-40 * 60_000));
    localStorage.setItem('ordenfix-auth', JSON.stringify({ state: { token: valid, email: 'a@a.com', emailVerificado: true, isAuthenticated: true }, version: 0 }));
    vi.resetModules();
    const { authStore: fresh } = await import('./auth.store');
    await fresh.persist.rehydrate();
    expect(fresh.getState()).toMatchObject({ token: valid, isAuthenticated: true });
  });

  it('sin offset persistido el mismo reloj adelantado sí lo vence (control)', async () => {
    const serverNowMs = Date.now();
    const iat = Math.floor(serverNowMs / 1000);
    const valid = `${b64url({ alg: 'HS256' })}.${b64url({ sid: 's1', auth_time: iat, iat, exp: iat + 1800, sub: 'a@a.com', tallerId: 1 })}.firma`;
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(serverNowMs + 40 * 60_000);
    localStorage.setItem('ordenfix-auth', JSON.stringify({ state: { token: valid, email: 'a@a.com', emailVerificado: true, isAuthenticated: true }, version: 0 }));
    vi.resetModules();
    const { authStore: fresh } = await import('./auth.store');
    await fresh.persist.rehydrate();
    expect(fresh.getState().isAuthenticated).toBe(false);
  });
});
