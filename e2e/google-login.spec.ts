import { expect, test, type Page } from '@playwright/test';
import { futureToken, inicioHeading, mockApi } from './helpers';
import { stubGoogleIdentity } from './googleStub';

const GOOGLE_API = 'http://localhost:8080/api/auth/google';
const session = () => ({ estado: 'SESION', token: futureToken(), type: 'Bearer', email: 'admin@mvgr.com', emailVerificado: true });
const pending = { estado: 'REGISTRO_PENDIENTE', email: 'ana@gmail.com', nombreSugerido: 'Ana Pérez' };
const legalDocument = {
  id: 7, tipo: 'TERMINOS', version: '1.0', titulo: 'Términos y Condiciones',
  sha256: 'a'.repeat(64), publicadoEn: '2026-12-11T12:00:00Z', contenido: '# Texto',
};

const prepare = async (page: Page) => {
  await mockApi(page);
  await stubGoogleIdentity(page);
  await page.route('http://localhost:8080/api/legales/documentos', (route) => route.fulfill({ json: [legalDocument] }));
};

test('Google: el taller existente entra al Inicio', async ({ page }) => {
  await prepare(page);
  const bodies: unknown[] = [];
  await page.route(GOOGLE_API, async (route) => {
    bodies.push(route.request().postDataJSON());
    await route.fulfill({ json: session() });
  });
  await page.goto('/login');
  await page.getByRole('button', { name: 'Continuar con Google' }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByRole('heading', { name: inicioHeading })).toBeVisible();
  expect(bodies).toEqual([{ accessToken: 'e2e-google-token' }]);
});

test('Google: registro pendiente, paso final y taller creado', async ({ page }) => {
  await prepare(page);
  const bodies: Record<string, unknown>[] = [];
  await page.route(GOOGLE_API, async (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>;
    bodies.push(body);
    await route.fulfill(body.nombreTaller ? { status: 201, json: session() } : { json: pending });
  });
  await page.goto('/register');
  await page.getByRole('button', { name: 'Continuar con Google' }).click();
  await expect(page.getByRole('heading', { name: 'Terminá de crear tu cuenta' })).toBeVisible();
  await expect(page.getByLabel('Cuenta de Google')).toHaveValue('ana@gmail.com');
  await expect(page.getByLabel('Tu nombre')).toHaveValue('Ana Pérez');
  await page.getByLabel('Nombre del taller').fill('Taller Ana');
  await page.getByRole('checkbox', { name: /Acepto/ }).check();
  await page.getByRole('button', { name: 'Crear taller' }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByRole('heading', { name: inicioHeading })).toBeVisible();
  expect(bodies.at(-1)).toMatchObject({ accessToken: 'e2e-google-token', nombreTaller: 'Taller Ana', nombreAdmin: 'Ana Pérez', documentosAceptados: [7] });
});

test('Google: el paso final entra en 320 px, sin desborde y con objetivos de 44 px', async ({ page }) => {
  await prepare(page);
  await page.route(GOOGLE_API, (route) => route.fulfill({ json: pending }));
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/login');
  await page.getByRole('button', { name: 'Continuar con Google' }).click();
  await expect(page.getByRole('heading', { name: 'Terminá de crear tu cuenta' })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const targets = [
    page.getByLabel('Nombre del taller'), page.getByLabel('Tu nombre'), page.getByLabel(/Teléfono/),
    page.getByRole('button', { name: 'Crear taller' }), page.getByRole('button', { name: 'Usar otra cuenta' }),
  ];
  for (const target of targets) {
    await target.scrollIntoViewIfNeeded();
    const box = await target.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
  }
});

test('Google: el botón propio mide lo mismo que Ingresar y no desborda en 320 px', async ({ page }) => {
  await prepare(page);
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/login');
  const google = page.getByRole('button', { name: 'Continuar con Google' });
  await expect(google).toBeEnabled();
  const primary = await page.getByRole('button', { name: 'Ingresar' }).boundingBox();
  const own = await google.boundingBox();
  // El navegador redondea la posición y la resta deja una diferencia de cienmilésimas de píxel.
  expect(own?.height ?? 0).toBeCloseTo(primary?.height ?? 0, 2);
  expect(own?.height ?? 0).toBeGreaterThanOrEqual(44);
  expect(own?.width ?? 0).toBeGreaterThanOrEqual(44);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('Google: cerrar la ventana no avisa nada y bloquearla explica qué hacer', async ({ page }) => {
  await mockApi(page);
  await stubGoogleIdentity(page, 'e2e-google-token', 'closed');
  await page.goto('/login');
  await page.getByRole('button', { name: 'Continuar con Google' }).click();
  await expect(page.getByRole('button', { name: 'Continuar con Google' })).toBeEnabled();
  await expect(page.getByRole('alert')).toHaveCount(0);

  const blocked = await page.context().newPage();
  await mockApi(blocked);
  await stubGoogleIdentity(blocked, 'e2e-google-token', 'blocked');
  await blocked.goto('/login');
  await blocked.getByRole('button', { name: 'Continuar con Google' }).click();
  await expect(blocked.getByRole('alert')).toContainText('Tu navegador bloqueó la ventana de Google');
});

test('Google: si el script no carga, la pantalla lo explica y el formulario sigue usable', async ({ page }) => {
  await mockApi(page);
  await page.goto('/login');
  await expect(page.getByRole('alert').filter({ hasText: 'No pudimos cargar el acceso con Google' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ingresar' })).toBeEnabled();
});
