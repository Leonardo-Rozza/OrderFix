import { expect, test } from '@playwright/test';
import { mockApi } from './helpers';

const fits = () => document.documentElement.scrollWidth <= window.innerWidth;

test('from the first screen to the code of the request, without signing in', async ({ page }) => {
  await mockApi(page);
  let sent: unknown;
  await page.route('**/api/solicitudes', async (route) => {
    sent = route.request().postDataJSON();
    await route.fulfill({ status: 201, json: { codigo: 'BAJ-7KQ2-M9XT', recibidaEn: '2026-12-28T18:04:00Z' } });
  });

  await page.goto('/');
  await page.getByRole('link', { name: 'Botón de baja de servicio' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Baja de servicio' })).toBeVisible();
  expect(await page.evaluate(fits)).toBe(true);

  await page.getByRole('radio', { name: /Cerrar la cuenta del taller/ }).check();
  await page.getByLabel('Tu email').fill('ana@taller.test');
  await page.getByRole('button', { name: 'Pedir la baja' }).click();

  await expect(page.getByText('BAJ-7KQ2-M9XT')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toBeInViewport();
  expect(await page.evaluate(fits)).toBe(true);
  expect(sent).toEqual({ tipo: 'BAJA_CUENTA', email: 'ana@taller.test', sitioWeb: '' });
});
