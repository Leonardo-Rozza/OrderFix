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

test('precios: los botones de los planes entran en una línea', async ({ page }) => {
  await mockApi(page);
  for (const width of [320, 640, 768, 1024, 1200, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/precios');
    for (const name of ['Empezar gratis', 'Probar PRO 14 días']) {
      const button = page.getByTestId('chooser').getByRole('link', { name });
      const lines = await button.evaluate((link) => {
        const range = document.createRange();
        range.selectNodeContents(link);
        return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size;
      });
      expect(lines, `${name} a ${width} px`).toBe(1);
      // The text never spills out of the button either.
      expect(await button.evaluate((link) => link.scrollWidth <= link.clientWidth), `${name} a ${width} px`).toBe(true);
    }
  }
});

test('precios: se lee con sesión y sin scroll horizontal en un teléfono angosto', async ({ page, context }) => {
  await seedAuth(context);
  await mockApi(page);
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/precios');

  await expect(page).toHaveURL(/\/precios$/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('article', { name: 'PRO', exact: true })).toContainText(/\$\s14\.900 por mes/);
  await expect(page.getByRole('region', { name: 'Precio de fundador' })).toContainText('primeros 20 talleres');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
