import { test, expect } from '@playwright/test';
import { seedAuth } from './helpers';
import { mockVentas } from './ventasMock';

test.beforeEach(async ({ page, context }) => {
  await seedAuth(context);
  await mockVentas(page);
});

test('Ventas: el lector agrega sin tocar el buscador, se cobra con vuelto y se puede deshacer', async ({ page }) => {
  await page.goto('/ventas');
  const cuenta = page.getByRole('region', { name: 'Cuenta' });
  await page.getByRole('button', { name: /Funda iPhone 13/ }).click();
  // Un lector escribe rápido y termina con Enter, con el foco en el último botón tocado.
  await page.keyboard.type('7790001234567');
  await page.keyboard.press('Enter');

  await expect(cuenta.getByRole('group', { name: 'Vidrio templado' })).toBeVisible();
  await expect(cuenta.getByLabel('Cantidad de Funda iPhone 13')).toHaveValue('1');
  await expect(page.getByRole('searchbox', { name: 'Buscar o escanear' })).toHaveValue('');

  await cuenta.getByText('Efectivo', { exact: true }).click();
  await cuenta.getByLabel('¿Con cuánto paga? (opcional)').fill('20000');
  await cuenta.getByRole('button', { name: /^Cobrar/ }).click();
  await expect(cuenta.getByRole('heading', { name: /Vuelto \$\s5\.500/ })).toBeFocused();

  await cuenta.getByRole('button', { name: 'Deshacer' }).click();
  await expect(cuenta.getByText(/Se deshizo la Venta N\.º 1/)).toBeVisible();
  await expect(cuenta.getByRole('group', { name: 'Vidrio templado' })).toBeVisible();
});

test('Ventas: Cobrar queda a la vista en una pantalla baja', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await page.goto('/ventas');
  await page.getByRole('button', { name: /Funda iPhone 13/ }).click();
  await page.getByRole('button', { name: /Vidrio templado/ }).click();
  await page.getByRole('region', { name: 'Cuenta' }).getByText('Efectivo', { exact: true }).click();
  await expect(page.getByRole('button', { name: /^Cobrar/ })).toBeInViewport({ ratio: 1 });
});

test('Ventas: la cuenta sobrevive a recargar y una venta hecha se anula con su motivo', async ({ page }) => {
  await page.goto('/ventas');
  await page.getByRole('button', { name: /Funda iPhone 13/ }).click();
  await page.reload();
  const cuenta = page.getByRole('region', { name: 'Cuenta' });
  await cuenta.getByText('Transferencia', { exact: true }).click();
  await cuenta.getByRole('button', { name: /^Cobrar/ }).click();
  await expect(cuenta.getByRole('heading', { name: 'Cobrado' })).toBeVisible();

  await page.getByRole('link', { name: 'Ventas hechas' }).click();
  await page.getByRole('button', { name: /Venta N\.º 1/ }).click();
  await page.getByRole('dialog', { name: 'Venta N.º 1' }).getByRole('button', { name: 'Anular venta' }).click();
  const anular = page.getByRole('dialog', { name: 'Anular Venta N.º 1' });
  await anular.getByLabel(/Motivo/).fill('Se arrepintió');
  await anular.getByRole('button', { name: 'Anular venta' }).click();
  await expect(anular).toBeHidden();
  await expect(page.getByRole('button', { name: /Venta N\.º 1/ })).toContainText('Anulada');
});
