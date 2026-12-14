import { test, expect, type Page } from '@playwright/test';
import { futureToken, greetingHeading, mockApi, seedAuth } from './helpers';

const T0 = new Date('2026-06-01T12:00:00Z');
const t0Seconds = Math.floor(T0.getTime() / 1000);
const MIN = 60_000;

/** Fake browser clock + a session issued "now" that lives `lifetimeSec`. */
const start = async (page: Page, lifetimeSec: number) => {
  await page.clock.install({ time: T0 });
  await mockApi(page);
  await seedAuth(page.context(), futureToken('ROLE_ADMIN', { iat: t0Seconds, lifetimeSec }));
};

/** Refresh mock driven by the fake browser clock, counting calls. */
const trackRefresh = async (page: Page) => {
  const seen = { count: 0, authorization: '' };
  await page.route('http://localhost:8080/api/auth/refresh', async (route) => {
    seen.count++;
    seen.authorization = route.request().headers()['authorization'] ?? '';
    const now = await page.evaluate(() => Math.floor(Date.now() / 1000));
    await route.fulfill({ json: {
      token: futureToken('ROLE_ADMIN', { iat: now, lifetimeSec: 1800, sid: 'e2e-session', authTime: t0Seconds }),
      type: 'Bearer', email: 'admin@mvgr.com', emailVerificado: true,
    } });
  });
  return seen;
};

test('la actividad pasados 60 s renueva el token', async ({ page }) => {
  await start(page, 1800);
  const refresh = await trackRefresh(page);
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: greetingHeading() })).toBeVisible();

  await page.mouse.click(10, 10);
  expect(refresh.count).toBe(0);

  await page.clock.runFor(61_000);
  await page.mouse.click(10, 10);
  await expect.poll(() => refresh.count).toBe(1);
  expect(refresh.authorization).toMatch(/^Bearer /);
  await expect(page).toHaveURL(/\/dashboard/);
});

test('sin actividad la sesión vence y /login avisa por inactividad', async ({ page }) => {
  await start(page, 1800);
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: greetingHeading() })).toBeVisible();

  await page.clock.runFor(31 * MIN);
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole('status').filter({ hasText: 'Cerramos tu sesión por inactividad. Ingresá de nuevo.' })).toBeVisible();
});

test('el aviso previo permite seguir conectado', async ({ page }) => {
  await start(page, 1800);
  const refresh = await trackRefresh(page);
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: greetingHeading() })).toBeVisible();

  await page.clock.runFor(28 * MIN + 5_000);
  const dialog = page.getByRole('dialog', { name: 'Tu sesión está por cerrarse por inactividad.' });
  await expect(dialog).toBeVisible();

  await dialog.getByRole('button', { name: 'Seguir conectado' }).click();
  await expect.poll(() => refresh.count).toBe(1);
  await expect(dialog).toBeHidden();

  // El vencimiento original pasa sin cerrar la sesión.
  await page.clock.runFor(5 * MIN);
  await expect(page).toHaveURL(/\/dashboard/);
});
