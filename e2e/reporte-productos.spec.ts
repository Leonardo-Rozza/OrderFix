import { test, expect } from '@playwright/test';
import { seedAuth } from './helpers';
import { mockReporte } from './reporteMock';

test.beforeEach(async ({ page, context }) => {
  await seedAuth(context);
  await page.clock.setFixedTime(new Date('2026-12-24T15:00:00Z'));
  await mockReporte(page);
});

test('Productos: el filtro de una categoría vale para todo, queda en el link y Atrás lo quita', async ({ page }) => {
  await page.goto('/numeros/productos');
  const resumen = page.getByRole('region', { name: 'Resumen de ventas' });
  await expect(resumen).toContainText(/\$\s16\.000/);
  await page.getByRole('region', { name: 'Por categoría' }).getByRole('button', { name: /Fundas/ }).click();
  await expect(page).toHaveURL(/\/numeros\/productos\?categoria=Fundas$/);
  await expect(resumen).toContainText(/\$\s9\.000/);
  await expect(page.getByRole('region', { name: 'Lo más y lo menos vendido' }).getByRole('listitem')).toHaveCount(1);

  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Filtrar por categoría' })).toHaveValue('c:Fundas');
  await page.goBack();
  await expect(resumen).toContainText(/\$\s16\.000/);
});

test('Productos: el gráfico se recorre con el teclado y con el mouse', async ({ page }) => {
  await page.goto('/numeros/productos');
  const grafico = page.getByRole('region', { name: 'Ventas por día' });
  await expect(grafico).toContainText('Mejor día: Viernes 18 de diciembre');
  await grafico.getByRole('button', { name: /^Viernes 18/ }).focus();
  await page.keyboard.press('Home');
  await expect(grafico.getByRole('button', { name: /^Martes 1 de/ })).toBeFocused();
  // Un día casi sin ventas también se puede señalar: responde la columna entera.
  await grafico.getByRole('button', { name: /^Viernes 4/ }).hover({ position: { x: 5, y: 5 } });
  await expect(grafico.locator('p').first()).toContainText(/Viernes 4 de diciembre\s*\$\s1\.000/);
});

test('Productos: el resumen pregunta por el mes y abre WhatsApp con el mensaje armado', async ({ page }) => {
  await page.goto('/numeros/productos');
  await page.getByRole('button', { name: 'Enviar resumen por WhatsApp' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Enviar resumen por WhatsApp' });
  await expect(dialogo).toContainText('¿Querés enviar por WhatsApp el resumen de ventas de diciembre de 2026?');
  await expect(dialogo).not.toContainText('Funda silicona');
  await expect(dialogo.getByRole('link', { name: 'Elegir otro contacto' })).toHaveAttribute('href', /^https:\/\/wa\.me\/\?text=/);
  const enlace = dialogo.getByRole('link', { name: 'Enviar al taller' });
  await expect(enlace).toHaveAttribute('href', /^https:\/\/wa\.me\/5491155550000\?text=/);
  const mensaje = new URL((await enlace.getAttribute('href'))!).searchParams.get('text');
  expect(mensaje).toContain('*Resumen de ventas de diciembre de 2026*');
  expect(mensaje).toContain('1. Funda silicona iPhone 13: 9 unidades');
  await page.keyboard.press('Escape');
  await expect(dialogo).toBeHidden();
});
