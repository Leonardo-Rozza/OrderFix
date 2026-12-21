import { test, expect } from '@playwright/test';
import { mockApi } from './helpers';

test('funciones: el índice lleva a cada módulo sin salir de la página', async ({ page }) => {
  await mockApi(page);
  await page.goto('/funciones');

  await page.getByRole('navigation', { name: 'En esta página' }).getByRole('link', { name: 'Inventario' }).click();
  await expect(page).toHaveURL(/\/funciones#inventario$/);
  await expect(page.getByRole('heading', { level: 2, name: 'Inventario' })).toBeInViewport();
});

test('funciones: sin scroll horizontal en un teléfono angosto', async ({ page }) => {
  await mockApi(page);
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/funciones');

  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
