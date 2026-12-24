import { test, expect } from '@playwright/test';
import { futureToken, seedAuth } from './helpers';
import { mockReporte } from './reporteMock';

test('Productos en el celular: el mes entero entra en el gráfico y nada se sale de la pantalla', async ({ page, context }) => {
  const ahora = new Date('2026-12-31T15:00:00Z');
  // La sesión se emite en la hora fija: con la del reloj real estaría vencida.
  await seedAuth(context, futureToken('ROLE_ADMIN', { iat: ahora.getTime() / 1000 - 60 }));
  await page.clock.setFixedTime(ahora);
  await mockReporte(page);
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 780 });
    await page.goto('/numeros/productos');
    const grafico = page.getByRole('region', { name: 'Ventas por día' });
    const columnas = grafico.getByRole('group').getByRole('button');
    await expect(columnas).toHaveCount(31);
    const marco = (await grafico.boundingBox())!;
    const ultima = (await columnas.last().boundingBox())!;
    expect(ultima.x + ultima.width).toBeLessThanOrEqual(marco.x + marco.width);
    await grafico.getByRole('button', { name: /^Viernes 4/ }).tap();
    await expect(grafico.locator('p').first()).toContainText('Viernes 4 de diciembre');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  }
});
