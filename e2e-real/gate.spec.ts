import { expect, test } from '@playwright/test';
import {
  acceptGate, emailFor, gateDialog, matches, openRegister, requestPublish, saveEvidence, verifyRegistrationRequest, verifySession,
  type LegalDoc,
} from './helpers';

// Corre en su propio proyecto, al final: publicar una versión nueva afecta a todas las cuentas que no la aceptaron.
test('una versión nueva de los términos bloquea con la reaceptación hasta aceptarla', async ({ page }, info) => {
  const email = emailFor('gate', info);
  const docs = await openRegister(page, email);
  const verifyOwner = verifySession(page, email);
  const registration = page.waitForResponse((response) => matches(response.url(), '/api/auth/register') && response.request().method() === 'POST');
  await page.getByRole('button', { name: 'Crear taller', exact: true }).click();
  const response = await registration;
  expect(response.status()).toBe(201);
  verifyRegistrationRequest(response.request(), docs);
  await verifyOwner();
  await expect(gateDialog(page)).toHaveCount(0);

  const version = '2.0';
  await requestPublish(version);

  // Cuenta (cierre, exportación) nunca se bloquea.
  await page.goto('/cuenta');
  await expect(page.getByRole('heading', { name: 'Tu cuenta', exact: true })).toBeVisible();
  await expect(gateDialog(page)).toHaveCount(0);

  // El área operativa muestra la pantalla bloqueante con la versión nueva.
  const pending = page.waitForResponse((reply) => matches(reply.url(), '/api/legales/pendientes') && reply.request().method() === 'GET');
  await page.goto('/dashboard');
  const pendingDocs = await (await pending).json() as LegalDoc[];
  expect(pendingDocs.map((doc) => `${doc.tipo}:${doc.version}`)).toEqual([`TERMINOS:${version}`]);
  const dialog = gateDialog(page);
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('link', { name: 'Términos y Condiciones', exact: true })).toHaveAttribute('href', '/terminos');
  await expect(dialog.getByRole('button', { name: 'Cerrar sesión', exact: true })).toBeEnabled();
  expect(await acceptGate(page)).toEqual([pendingDocs[0].id]);
  await expect(page.getByRole('heading', { name: /Hola, Prueba local/ })).toBeVisible();

  // Aceptada, no vuelve a aparecer.
  await page.reload();
  await expect(page.getByRole('heading', { name: /Hola, Prueba local/ })).toBeVisible();
  await expect(gateDialog(page)).toHaveCount(0);
  saveEvidence({ case: 'gate', project: info.project.name, email, documentIds: docs.map((doc) => doc.id), gateVersion: version });
});
