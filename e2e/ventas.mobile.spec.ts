import { test, expect } from '@playwright/test';
import { seedAuth } from './helpers';
import { mockVentas } from './ventasMock';

test('Ventas en el celular: se arma la cuenta, se cobra y no se corre nada de lugar', async ({ page, context }) => {
  await seedAuth(context);
  await mockVentas(page);
  await page.goto('/ventas');
  await page.getByRole('button', { name: /Funda iPhone 13/ }).click();

  await page.getByRole('button', { name: 'Artículo suelto' }).click();
  const suelto = page.getByRole('dialog', { name: 'Artículo suelto' });
  await suelto.getByLabel(/Qué es/).fill('Cable usado');
  await suelto.getByLabel(/Precio/).fill('3500');
  await suelto.getByRole('button', { name: 'Agregar a la cuenta' }).click();
  await expect(suelto).toBeHidden();

  const ancho = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  expect(ancho[0]).toBeLessThanOrEqual(ancho[1]);

  await page.getByRole('button', { name: /Ver la cuenta/ }).click();
  const cuenta = page.getByRole('dialog', { name: 'Cuenta' });
  await cuenta.getByText('Tarjeta', { exact: true }).click();
  const cobrar = cuenta.getByRole('button', { name: /^Cobrar/ });
  await expect(cobrar).toBeInViewport({ ratio: 1 });
  await cobrar.click();
  await expect(cuenta.getByRole('heading', { name: 'Cobrado' })).toBeVisible();
  await cuenta.getByRole('button', { name: 'Listo' }).click();
  await expect(cuenta).toBeHidden();
  await expect(page.getByRole('button', { name: /Ver la cuenta/ })).toBeHidden();
});
