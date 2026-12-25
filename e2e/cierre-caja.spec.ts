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
  // Lo que faltaba aparece: se cierra de nuevo y queda compensado.
  await expect(caja).toContainText(/De los cierres anteriores faltan \$\s500,50/);
  await page.getByRole('button', { name: 'Cerrar caja' }).click();
  await cierre.getByLabel(/¿Cuánto efectivo contaste\?/).fill('10500,5');
  await expect(cierre.getByRole('status')).toContainText('Compensa lo que faltaba');
  await cierre.getByLabel(/¿Qué pasó\?/).fill('Lo tenía en el bolsillo');
  await cierre.getByRole('button', { name: 'Cerrar caja' }).click();
  await expect(cierre).toBeHidden();
  await expect(caja).not.toContainText('De los cierres anteriores');

  await page.getByRole('button', { name: /Cierre.*Sobran/ }).click();
  await page.getByRole('dialog', { name: 'Cierre de caja' }).getByRole('button', { name: 'Anular' }).click();
  const anularUltimo = page.getByRole('dialog', { name: 'Anular cierre de caja' });
  await anularUltimo.getByLabel(/Motivo/).fill('Era otra cosa');
  await anularUltimo.getByRole('button', { name: 'Anular' }).click();
  await expect(anularUltimo).toBeHidden();
  await expect(caja).toContainText(/faltan \$\s500,50/);
  await page.getByRole('button', { name: /Cierre.*Faltan/ }).click();
  await page.getByRole('dialog', { name: 'Cierre de caja' }).getByRole('button', { name: 'Anular' }).click();
  const anular = page.getByRole('dialog', { name: 'Anular cierre de caja' });
  await anular.getByLabel(/Motivo/).fill('Conté mal');
  await anular.getByRole('button', { name: 'Anular' }).click();
  await expect(anular).toBeHidden();
  await expect(page.getByRole('button', { name: /Cierre.*Anulado/ })).toHaveCount(2);
  await expect(caja).toContainText(/\$\s50\.000,50/);
});
