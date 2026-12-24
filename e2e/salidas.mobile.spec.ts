import { test, expect } from '@playwright/test';
import { seedAuth } from './helpers';
import { mockSalidas } from './salidasMock';

test('Salidas en el celular: se registra y nada se corre de lugar', async ({ page, context }) => {
  await seedAuth(context);
  await mockSalidas(page);
  await page.goto('/salidas');
  await page.getByRole('button', { name: 'Registrar salida' }).click();
  const form = page.getByRole('dialog', { name: 'Registrar salida' });
  await form.getByLabel(/¿Cuánto salió\?/).fill('99999999,99');
  await form.getByText('Alquiler, servicios e impuestos', { exact: true }).click();
  await form.getByText('MercadoPago', { exact: true }).click();
  await form.getByLabel(/Detalle/).fill('Alquiler-del-local-de-la-avenida-sin-ningún-espacio-para-cortar-la-línea');
  const registrar = form.getByRole('button', { name: 'Registrar' });
  await expect(registrar).toBeInViewport({ ratio: 1 });
  await registrar.click();
  await expect(form).toBeHidden();

  await expect(page.getByRole('region', { name: 'Resumen de salidas' })).toContainText(/\$\s99\.999\.999,99/);
  await expect(page.getByRole('region', { name: 'Salidas del período' })).toContainText('Alquiler-del-local');
  const ancho = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  expect(ancho[0]).toBeLessThanOrEqual(ancho[1]);
});
