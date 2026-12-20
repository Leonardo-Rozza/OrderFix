import { expect, test } from '@playwright/test';
import { mockApi, seedAuth } from './helpers';

const stats = {
  reparacionesPorEstado: { INGRESADO: 3, EN_PROCESO: 2, ESPERANDO_REPUESTO: 1, COMPLETADO: 2, ENTREGADO: 4 },
  totalReparaciones: 12, reparacionesEsteMes: 12, equiposListos: 2, ultimasReparaciones: [], tecnicos: [],
  dinero: { cobradoHoy: 0, cobradoMes: 0, pendienteDeCobro: 0, ordenesConSaldo: 0, ticketPromedioMes: null, entregadasMes: 0 },
  taller: {
    activas: 8, atrasadas: 2, listosParaRetirar: 2, listosDemorados: 1, diasDemora: 7,
    presupuestosEsperando: 0, tiempoPromedioDias: 3, avisosPendientes: 0,
  },
};

for (const width of [320, 390, 1280, 1920]) {
  test(`Inicio dice cómo está el taller y cada etapa abre su tablero (${width}px)`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 900 });
    await seedAuth(context);
    await mockApi(page);
    await page.route('**/api/dashboard', (route) => route.fulfill({ json: stats }));

    await page.goto('/dashboard');

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('8 equipos en el taller, 2 atrasados');
    await expect(page.getByTestId('riel-INGRESO').locator('.riel-etiqueta')).toHaveCount(3);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

    const pendientes = page.getByRole('region', { name: 'Para resolver' }).getByRole('link');
    await expect(pendientes).toHaveCount(2);
    for (const fila of await pendientes.all()) {
      expect(Math.round((await fila.boundingBox())?.height ?? 0)).toBeGreaterThanOrEqual(44);
    }

    // The whole stage is the target, not only its name.
    const etapa = page.locator('.riel-fase').filter({ has: page.getByRole('link', { name: 'En trabajo', exact: true }) });
    const caja = (await etapa.boundingBox())!;
    expect(caja.height).toBeGreaterThanOrEqual(44);
    await page.mouse.click(caja.x + caja.width - 24, caja.y + 24);
    await expect(page).toHaveURL(/\/reparaciones\?vista=board&etapa=EN_TRABAJO$/);
  });
}

test('con menos movimiento las etiquetas aparecen colgadas, sin animación', async ({ page, context }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seedAuth(context);
  await mockApi(page);
  await page.route('**/api/dashboard', (route) => route.fulfill({ json: stats }));
  await page.goto('/dashboard');

  const etiqueta = page.getByTestId('riel-INGRESO').locator('.riel-etiqueta').first();
  await expect(etiqueta).toBeVisible();
  expect(await etiqueta.evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
});
