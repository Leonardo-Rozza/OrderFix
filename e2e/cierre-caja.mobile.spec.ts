import { test, expect } from '@playwright/test';
import { seedAuth } from './helpers';
import { mockCierreCaja } from './cierreCajaMock';

test('Cierre de caja en el celular: con importes largos nada se corre de lugar', async ({ page, context }) => {
  await seedAuth(context);
  await mockCierreCaja(page);
  await page.goto('/salidas/cierre');
  await page.getByRole('button', { name: 'Empezar' }).click();
  const inicio = page.getByRole('dialog', { name: 'Empezar a usar el cierre de caja' });
  await inicio.getByLabel(/¿Cuánto efectivo hay ahora\?/).fill('99999999,99');
  await inicio.getByRole('button', { name: 'Empezar' }).click();
  await expect(inicio).toBeHidden();

  await page.getByRole('button', { name: 'Cerrar caja' }).click();
  const cierre = page.getByRole('dialog', { name: 'Cerrar caja' });
  await cierre.getByLabel(/¿Cuánto efectivo contaste\?/).fill('1');
  await cierre.getByLabel(/¿Qué pasó\?/).fill('Una-nota-larga-sin-ningún-espacio-para-cortar-la-línea-en-la-pantalla-del-celular');
  const cerrar = cierre.getByRole('button', { name: 'Cerrar caja' });
  await expect(cerrar).toBeInViewport({ ratio: 1 });
  await cerrar.click();
  await expect(cierre).toBeHidden();
  await expect(page.getByRole('region', { name: 'Historial de cierres' })).toContainText(/Faltan \$\s100\.039\.999,49/);
  const ancho = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  expect(ancho[0]).toBeLessThanOrEqual(ancho[1]);
});
