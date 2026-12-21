import { test, expect } from '@playwright/test';
import { mockApi, seedAuth } from './helpers';

test('precios: el control cambia el plan recomendado al pasar el límite gratis', async ({ page }) => {
  await mockApi(page);
  await page.goto('/precios');

  const slider = page.getByRole('slider', { name: '¿Cuántos equipos recibís por mes?' });
  await expect(page.getByRole('article', { name: 'Plan gratis' })).toHaveAttribute('data-recommended', '');

  await slider.fill('26');
  await expect(page.getByText('+1 que no entra en el plan gratis')).toBeVisible();
  await expect(page.getByRole('article', { name: 'PRO', exact: true })).toHaveAttribute('data-recommended', '');
});

test('precios: se lee con sesión y sin scroll horizontal en un teléfono angosto', async ({ page, context }) => {
  await seedAuth(context);
  await mockApi(page);
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/precios');

  await expect(page).toHaveURL(/\/precios$/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
