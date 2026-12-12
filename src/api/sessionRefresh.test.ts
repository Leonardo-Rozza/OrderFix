import { beforeEach, describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { refreshSession } from './sessionRefresh';
import { authStore } from '../store/auth.store';
import { API, server } from '../test/server';

const b64url = (o: object) => btoa(JSON.stringify(o)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
const tokenOf = (sid: string, iat: number) =>
  `${b64url({ alg: 'HS256' })}.${b64url({ sid, auth_time: 1, iat, sub: 'a@a.com', tallerId: 1, exp: Math.floor(Date.now() / 1000) + 1800 })}.firma`;

beforeEach(() => authStore.getState().logout());

describe('refreshSession', () => {
  it('sends the current token, renews the store and keeps the session', async () => {
    const first = tokenOf('s1', 100);
    const next = tokenOf('s1', 200);
    authStore.getState().login(first, 'a@a.com', false);
    let authorization: string | null = null;
    server.use(http.post(`${API}/auth/refresh`, ({ request }) => {
      authorization = request.headers.get('authorization');
      return HttpResponse.json({ token: next, type: 'Bearer', email: 'a@a.com', emailVerificado: true });
    }));
    await expect(refreshSession()).resolves.toBe('renewed');
    expect(authorization).toBe(`Bearer ${first}`);
    expect(authStore.getState()).toMatchObject({ token: next, emailVerificado: true, isAuthenticated: true });
  });

  it('is single-flight: concurrent callers share one request', async () => {
    authStore.getState().login(tokenOf('s1', 100), 'a@a.com');
    let calls = 0;
    server.use(http.post(`${API}/auth/refresh`, () => {
      calls++;
      return HttpResponse.json({ token: tokenOf('s1', 200), type: 'Bearer', email: 'a@a.com', emailVerificado: true });
    }));
    const [a, b] = await Promise.all([refreshSession(), refreshSession()]);
    expect([a, b]).toEqual(['renewed', 'renewed']);
    expect(calls).toBe(1);
  });

  it.each([
    [401, { code: 'SESION_VENCIDA' }, 'ended'],
    [401, {}, 'ended'],
    [403, {}, 'ended'],
    [500, {}, 'unavailable'],
  ])('maps a %s answer %j to %s without touching the store', async (status, body, outcome) => {
    const token = tokenOf('s1', 100);
    authStore.getState().login(token, 'a@a.com');
    server.use(http.post(`${API}/auth/refresh`, () => HttpResponse.json(body, { status })));
    await expect(refreshSession()).resolves.toBe(outcome);
    expect(authStore.getState()).toMatchObject({ token, isAuthenticated: true });
  });

  it('treats a network failure as unavailable', async () => {
    authStore.getState().login(tokenOf('s1', 100), 'a@a.com');
    server.use(http.post(`${API}/auth/refresh`, () => HttpResponse.error()));
    await expect(refreshSession()).resolves.toBe('unavailable');
    expect(authStore.getState().isAuthenticated).toBe(true);
  });

  it('rejects a response without session claims or for another session', async () => {
    const token = tokenOf('s1', 100);
    authStore.getState().login(token, 'a@a.com');
    server.use(http.post(`${API}/auth/refresh`, () => HttpResponse.json({ token: 'opaco', email: 'a@a.com' })));
    await expect(refreshSession()).resolves.toBe('unavailable');
    server.use(http.post(`${API}/auth/refresh`, () => HttpResponse.json({ token: tokenOf('otra', 200), email: 'a@a.com' })));
    await expect(refreshSession()).resolves.toBe('unavailable');
    expect(authStore.getState().token).toBe(token);
  });

  it('ignores the answer when the session was replaced while it was in flight', async () => {
    authStore.getState().login(tokenOf('s1', 100), 'a@a.com');
    server.use(http.post(`${API}/auth/refresh`, () => {
      authStore.getState().logout();
      return HttpResponse.json({}, { status: 401 });
    }));
    await expect(refreshSession()).resolves.toBe('stale');
    expect(authStore.getState().isAuthenticated).toBe(false);
  });

  it('does nothing without a session', async () => {
    await expect(refreshSession()).resolves.toBe('stale');
  });
});
