import { test, expect } from '@playwright/test';
import type { AuthResponse } from '../src/types';
import {
  acceptCheckbox, api, emailFor, fill, matches, noHorizontalOverflow, openAccountHistory, saveEvidence, storedTokenMatches,
  verifyNoPasswordStorage, verifyPasswordRecovery, verifyRegistrationRequest, verifySession, type LegalDoc,
} from './helpers';

test('crea una cuenta aceptando los documentos publicados y ve su historial', async ({ page }, info) => {
  const email = emailFor('created', info);
  const registerRequests: string[] = [];
  page.on('request', (request) => { if (matches(request.url(), '/api/auth/register') && request.method() === 'POST') registerRequests.push(request.url()); });
  const listed = page.waitForResponse((response) => matches(response.url(), '/api/legales/documentos') && response.request().method() === 'GET');
  await page.goto('/register');
  const docs = await (await listed).json() as LegalDoc[];
  const terms = docs.find((doc) => doc.tipo === 'TERMINOS')!;
  const privacy = docs.find((doc) => doc.tipo === 'PRIVACIDAD')!;
  await fill(page, email);

  // La casilla es obligatoria y no viene tildada: sin ella no hay solicitud de alta.
  const checkbox = acceptCheckbox(page);
  await expect(checkbox).not.toBeChecked();
  await page.getByRole('button', { name: 'Crear taller', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Tenés que aceptar' })).toBeVisible();
  expect(registerRequests).toEqual([]);

  // Los enlaces abren la página pública en otra pestaña, sin perder el formulario.
  const field = checkbox.locator('xpath=..');
  const [termsTab] = await Promise.all([
    page.context().waitForEvent('page'),
    field.getByRole('link', { name: terms.titulo, exact: true }).click(),
  ]);
  await expect(termsTab.getByRole('heading', { level: 1, name: 'Términos y Condiciones' })).toBeVisible();
  await expect(termsTab.getByRole('link', { name: 'Política de Privacidad', exact: true })).toHaveAttribute('href', '/privacidad');
  expect(new URL(termsTab.url()).pathname).toBe('/terminos');
  await noHorizontalOverflow(termsTab);
  await termsTab.close();
  await expect(page.getByLabel('Email', { exact: true })).toHaveValue(email);
  await expect(field.getByRole('link', { name: privacy.titulo, exact: true })).toHaveAttribute('href', '/privacidad');

  await checkbox.check();
  let token = '';
  const session = verifySession(page, email, async () => {
    // Mientras el email está pendiente, Cuenta ya muestra la aceptación registrada.
    await openAccountHistory(page, 'Aceptado al crear la cuenta', docs);
    await expect(page.getByRole('button', { name: 'Ya lo confirmé', exact: true })).toBeVisible();
    expect(await storedTokenMatches(page, token)).toBe(true);
  });
  const registration = page.waitForResponse((response) => matches(response.url(), '/api/auth/register') && response.request().method() === 'POST');
  await page.getByRole('button', { name: 'Crear taller', exact: true }).click();
  const response = await registration;
  expect(response.status()).toBe(201);
  expect(response.headers()['cache-control']).toBe('no-store');
  token = (await response.json() as AuthResponse).token;
  expect(typeof token === 'string' && token.length > 0).toBe(true);
  verifyRegistrationRequest(response.request(), docs);
  await session();
  const historyIds = await openAccountHistory(page, 'Aceptado al crear la cuenta', docs);
  await expect(page.getByRole('button', { name: 'Ya lo confirmé', exact: true })).toHaveCount(0);
  expect(await storedTokenMatches(page, token)).toBe(true);
  await verifyNoPasswordStorage(page);

  // Cada elemento del historial lleva a esa versión exacta, pública.
  await page.getByRole('region', { name: 'Términos y privacidad', exact: true })
    .getByRole('link', { name: `Leer ${terms.titulo} versión ${terms.version}`, exact: true }).click();
  await expect(page).toHaveURL(`${new URL(page.url()).origin}/legales/${terms.id}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Términos y Condiciones' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('region', { name: 'Términos y privacidad', exact: true })).toBeVisible();

  const recovery = await verifyPasswordRecovery(page, email, token, emailFor('reset-missing', info));
  saveEvidence({ case: 'created', project: info.project.name, email, documentIds: docs.map((doc) => doc.id), historyDocumentIds: historyIds, recovery });
});

test('un fallo al leer los documentos bloquea el registro sin fallback y permite reintentar', async ({ page }, info) => {
  const email = emailFor('blocked', info);
  let registrations = 0;
  let failedReads = 0;
  page.on('request', (request) => { if (matches(request.url(), '/api/auth/register') && request.method() === 'POST') registrations++; });
  await page.route(`${api}/api/legales/documentos`, async (route) => { failedReads++; await route.abort('failed'); });
  await page.goto('/register');
  await fill(page, email);
  const alert = page.getByRole('alert').filter({ hasText: 'No pudimos cargar los documentos legales' });
  await expect(alert).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('button', { name: 'Crear taller', exact: true })).toBeDisabled();
  await expect(acceptCheckbox(page)).toHaveCount(0);
  expect(failedReads).toBeGreaterThan(0);
  expect(registrations).toBe(0);
  await noHorizontalOverflow(page);

  // Al volver la red, Reintentar muestra la casilla; el alta sigue sin enviarse.
  await page.unroute(`${api}/api/legales/documentos`);
  await alert.getByRole('button', { name: 'Reintentar', exact: true }).click();
  await expect(acceptCheckbox(page)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Crear taller', exact: true })).toBeEnabled();
  expect(registrations).toBe(0);
  saveEvidence({ case: 'blocked', project: info.project.name, email });
});
