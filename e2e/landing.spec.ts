import { test, expect } from '@playwright/test';
import { mockApi, seedAuth } from './helpers';

test('landing: una visita sin sesión ve la landing y los CTA llevan a registro y login', async ({ page }) => {
  await mockApi(page);

  await page.goto('/');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('taller de reparaciones');
  await expect(page.getByText('14 días de prueba, sin tarjeta.').first()).toBeVisible();

  await page.getByRole('main').getByRole('link', { name: 'Probar gratis' }).first().click();
  await expect(page).toHaveURL(/\/register$/);

  await page.goto('/');
  await page.getByRole('main').getByRole('link', { name: 'Ya tengo cuenta' }).click();
  await expect(page).toHaveURL(/\/login$/);

  await page.goto('/');
  await page.getByRole('banner').getByRole('link', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test('landing: con sesión, / lleva al dashboard', async ({ page, context }) => {
  await seedAuth(context);
  await mockApi(page);

  await page.goto('/');
  await expect(page).toHaveURL(/\/dashboard$/);
});
