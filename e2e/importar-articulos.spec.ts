import { test, expect } from '@playwright/test';
import { seedAuth } from './helpers';
import { LISTA, mockImportar } from './importarMock';

test('un Excel desprolijo: se confirman las columnas, se ve qué falla y se carga solo lo que sirve', async ({ page, context }) => {
  await seedAuth(context);
  const pedidos = await mockImportar(page);
  await page.goto('/inventario');
  await page.getByRole('link', { name: 'Cargar desde Excel' }).click();
  await expect(page).toHaveURL(/\/inventario\/importar$/);

  const elegir = page.getByLabel('Elegir archivo');
  await elegir.setInputFiles({ ...LISTA, name: 'lista.xls' });
  await expect(page.getByRole('alert')).toContainText('Tiene que ser un Excel .xlsx');
  await elegir.setInputFiles(LISTA);
  await expect(page.getByText('El nombre queda: Repuesto + Marca.')).toBeVisible();
  await page.getByRole('button', { name: 'Revisar antes de cargar' }).click();

  await expect(page.getByRole('heading', { name: /Así va a quedar/ })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /FUNDAS IMPORTADAS/ })).not.toBeChecked();
  await page.getByRole('button', { name: 'Con problemas (31)' }).click();
  await expect(page.getByRole('list', { name: 'Motivos' })).toContainText('15 filas: No entendimos el costo');
  expect(pedidos).toEqual(['/lectura', '/revision']);
  await page.getByRole('button', { name: 'Cargar 1 artículo y actualizar 1' }).click();
  await expect(page.getByRole('heading', { name: '1 artículo nuevo y 1 actualizado' })).toBeVisible();
  expect(pedidos.at(-1)).toBe('/carga');
});

test('la plantilla se descarga y es un Excel', async ({ page, context }) => {
  await seedAuth(context);
  await mockImportar(page);
  await page.goto('/inventario/importar');
  const [descarga] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Descargar plantilla' }).click()]);
  expect(descarga.suggestedFilename()).toMatch(/\.xlsx$/);
  const respuesta = await page.request.get('/plantilla-articulos.xlsx');
  expect((await respuesta.body()).subarray(0, 2).toString()).toBe('PK');
});
