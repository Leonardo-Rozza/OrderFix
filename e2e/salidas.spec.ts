import { test, expect } from '@playwright/test';
import { seedAuth } from './helpers';
import { mockSalidas } from './salidasMock';

test.beforeEach(async ({ page, context }) => {
  await seedAuth(context);
  await mockSalidas(page);
});

test('Salidas: se registra con el teclado, suma en el total y se anula con su motivo', async ({ page }) => {
  await page.goto('/salidas');
  await page.getByRole('button', { name: 'Registrar salida' }).click();
  const form = page.getByRole('dialog', { name: 'Registrar salida' });
  await form.getByLabel(/¿Cuánto salió\?/).fill('18500,5');
  // Las opciones son radios: se llega con Tab y se eligen con la barra.
  await page.keyboard.press('Tab');
  await page.keyboard.press('Space');
  await expect(form.getByRole('radio', { name: 'Mercadería y repuestos' })).toBeChecked();
  await form.getByText('Efectivo', { exact: true }).click();
  await form.getByLabel(/Detalle/).fill('Módulo A32');
  await form.getByRole('button', { name: 'Registrar' }).click();
  await expect(form).toBeHidden();

  const resumen = page.getByRole('region', { name: 'Resumen de salidas' });
  await expect(resumen).toContainText(/\$\s18\.500,50/);
  await page.getByRole('button', { name: /Módulo A32/ }).click();
  await page.getByRole('button', { name: 'Anular salida' }).click();
  const anular = page.getByRole('dialog', { name: 'Anular salida' });
  await anular.getByLabel(/Motivo/).fill('La cargué dos veces');
  await anular.getByRole('button', { name: 'Anular salida' }).click();
  await expect(anular).toBeHidden();
  await expect(page.getByRole('button', { name: /Módulo A32/ })).toContainText('Anulada');
  await expect(resumen).toContainText('0 salidas, sin las anuladas');
});

for (const width of [1024, 1100, 1199, 1200, 1280]) {
  test(`el menú de escritorio entra completo a ${width} px y no pisa el logo`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/salidas');
    const nav = page.getByRole('navigation', { name: 'Principal' }).first();
    await expect(nav.getByRole('link', { name: 'Salidas' })).toHaveAttribute('aria-current', 'page');
    // Lo que no entra queda escondido sin ninguna señal: tiene que verse todo.
    await expect.poll(() => nav.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
    await expect(nav.getByRole('link', { name: 'Inventario' })).toBeInViewport({ ratio: 1 });
    const logo = (await page.locator('header').getByRole('link').first().boundingBox())!;
    const menu = (await nav.boundingBox())!;
    expect(menu.x).toBeGreaterThanOrEqual(logo.x + logo.width);
  });
}
