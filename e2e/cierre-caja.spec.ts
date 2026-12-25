import { test, expect } from '@playwright/test';
import { seedAuth } from './helpers';
import { mockCierreCaja } from './cierreCajaMock';

test('Cierre de caja: se empieza, se cierra dejando una parte y se anula', async ({ page, context }) => {
  await seedAuth(context);
  await mockCierreCaja(page);
  await page.goto('/salidas');
  await page.getByRole('navigation', { name: 'Secciones de Salidas' }).getByRole('link', { name: 'Cierre de caja' }).click();
  await expect(page).toHaveURL(/\/salidas\/cierre$/);
  await page.getByRole('button', { name: 'Empezar' }).click();
  const inicio = page.getByRole('dialog', { name: 'Empezar a usar el cierre de caja' });
  await inicio.getByLabel(/¿Cuánto efectivo hay ahora\?/).fill('10000');
  await page.keyboard.press('Enter');
  await expect(inicio).toBeHidden();

  const caja = page.getByRole('region', { name: 'Efectivo en la caja' });
  await expect(caja).toContainText(/\$\s50\.000,50/);
  await page.getByRole('button', { name: 'Cerrar caja' }).click();
  const cierre = page.getByRole('dialog', { name: 'Cerrar caja' });
  await cierre.getByLabel(/¿Cuánto efectivo contaste\?/).fill('49500');
  await expect(cierre.getByRole('status')).toHaveText(/Faltan \$\s500,50/);
  await cierre.getByText('Una parte', { exact: true }).click();
  await cierre.getByLabel(/¿Cuánto dejás\?/).fill('10000');
  await expect(cierre.getByText(/Retirás \$\s39\.500/)).toBeVisible();
  await cierre.getByRole('button', { name: 'Cerrar caja' }).click();
  await expect(cierre).toBeHidden();

  // El período siguiente empieza con lo que quedó.
  await expect(caja).toContainText(/tendría que haber\$\s10\.000/);
  await page.getByRole('button', { name: /Cierre.*Faltan/ }).click();
  await page.getByRole('dialog', { name: 'Cierre de caja' }).getByRole('button', { name: 'Anular' }).click();
  const anular = page.getByRole('dialog', { name: 'Anular cierre de caja' });
  await anular.getByLabel(/Motivo/).fill('Conté mal');
  await anular.getByRole('button', { name: 'Anular' }).click();
  await expect(anular).toBeHidden();
  await expect(page.getByRole('button', { name: /Cierre.*Anulado/ })).toBeVisible();
  await expect(caja).toContainText(/\$\s50\.000,50/);
});
