import { test, expect } from '@playwright/test';
import { seedAuth } from './helpers';
import { LISTA, mockImportar } from './importarMock';

test('en el celular el botón de cargar queda siempre a la vista y nada se sale de la pantalla', async ({ page, context }) => {
  await seedAuth(context);
  await mockImportar(page);
  await page.goto('/inventario/importar');
  await page.getByLabel('Elegir archivo').setInputFiles(LISTA);
  const ancho = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await expect(page.getByText('El nombre queda: Repuesto + Marca.')).toBeVisible();
  expect(await ancho()).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Revisar antes de cargar' }).click();
  await page.getByRole('button', { name: 'Con problemas (31)' }).click();
  const cargar = page.getByRole('button', { name: 'Cargar 1 artículo y actualizar 1' });
  await expect(cargar).toBeInViewport({ ratio: 1 });
  expect(await ancho()).toBeLessThanOrEqual(0);
  // Recibe el toque: la barra de abajo no lo tapa.
  await cargar.click();
  await expect(page.getByRole('heading', { name: '1 artículo nuevo y 1 actualizado' })).toBeVisible();
});
