import { test, expect } from '@playwright/test';
import { futureToken, mockApi, seedAuth } from './helpers';

const nav = (page: import('@playwright/test').Page) => page.getByRole('navigation', { name: 'Principal' }).first();

test.beforeEach(async ({ page, context }) => {
  await seedAuth(context);
  await page.clock.setFixedTime(new Date('2026-12-19T15:00:00Z'));
});

test('Números: un solo ítem de menú abre Cobros, y Ganancias es una pestaña', async ({ page }) => {
  await mockApi(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/dashboard');

  const topBar = page.getByRole('navigation', { name: 'Principal' });
  await expect(topBar.getByRole('link', { name: 'Cobros', exact: true })).toHaveCount(0);
  await expect(topBar.getByRole('link', { name: 'Ganancias', exact: true })).toHaveCount(0);
  await topBar.getByRole('link', { name: 'Números', exact: true }).click();

  await expect(page).toHaveURL(/\/numeros\/cobros$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Números' })).toBeVisible();
  await expect(topBar.getByRole('link', { name: 'Números', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('tab', { name: 'Cobros' })).toHaveAttribute('aria-selected', 'true');

  await page.getByRole('tab', { name: 'Ganancias' }).click();
  await expect(page).toHaveURL(/\/numeros\/ganancias$/);
  await expect(topBar.getByRole('link', { name: 'Números', exact: true })).toHaveAttribute('aria-current', 'page');
});

test('Números: el período es uno solo y se conserva al cambiar de pestaña, con el teclado y con Atrás', async ({ page }) => {
  await mockApi(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/numeros/cobros');

  await expect(page.getByRole('heading', { name: 'Diciembre 2026' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Período/ })).toHaveCount(1);

  await page.getByRole('button', { name: /^Mes anterior/ }).click();
  await expect(page).toHaveURL(/\/numeros\/cobros\?mes=2026-11$/);

  const cobros = page.getByRole('tab', { name: 'Cobros' });
  await cobros.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page).toHaveURL(/\/numeros\/ganancias\?mes=2026-11$/);
  await expect(page.getByRole('tab', { name: 'Ganancias' })).toBeFocused();
  await expect(page.getByRole('heading', { name: 'Noviembre 2026' })).toBeVisible();

  await page.keyboard.press('ArrowLeft');
  await expect(page).toHaveURL(/\/numeros\/cobros\?mes=2026-11$/);

  await page.goBack();
  await expect(page).toHaveURL(/\/numeros\/ganancias\?mes=2026-11$/);
  await expect(page.getByRole('tab', { name: 'Ganancias' })).toHaveAttribute('aria-selected', 'true');
});

test('Números: /caja y /ganancias siguen funcionando y llevan su período', async ({ page }) => {
  await mockApi(page);
  await page.goto('/caja?desde=2026-08-01&hasta=2026-08-15&externo=1');
  await expect(page).toHaveURL(/\/numeros\/cobros\?desde=2026-08-01&hasta=2026-08-15&externo=1$/);
  await expect(page.getByRole('button', { name: 'Período: 1 ago – 15 ago 2026', exact: true })).toBeVisible();

  await page.goto('/ganancias?mes=2026-10');
  await expect(page).toHaveURL(/\/numeros\/ganancias\?mes=2026-10$/);
  await expect(page.getByRole('heading', { name: 'Octubre 2026' })).toBeVisible();

  await page.goto('/numeros');
  await expect(page).toHaveURL(/\/numeros\/cobros$/);
});

test('Números: un empleado con la caja del día ve solo Cobros y nunca Ganancias', async ({ page, context }) => {
  await seedAuth(context, futureToken('ROLE_USER'));
  const pedidos: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.endsWith('/api/ganancias')) pedidos.push(request.url());
  });
  await mockApi(page, {
    perfil: {
      usuario: { id: 2, username: 'Empleado', email: 'empleado@synthetic.invalid', role: 'USER', emailVerificado: true },
      taller: { id: 1, nombre: 'Taller', telefono: null, empleadosVenCajaDelDia: true },
    },
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/numeros/ganancias');

  await expect(page).toHaveURL(/\/numeros\/cobros$/);
  await expect(page.getByText('Ves solo la caja de hoy.')).toBeVisible();
  await expect(page.getByRole('tab')).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Resumen del período' })).toHaveCount(0);
  await expect(page.getByText('Ganancias')).toHaveCount(0);
  expect(pedidos).toEqual([]);
  void nav;
});

test('Números: las pestañas son tarjetas con Cobrado, Total trabajado y Ganancia, sin repetirlos dentro', async ({ page }) => {
  await mockApi(page, {
    caja: { desde: '2026-12-01', hasta: '2026-12-19', totalCobrado: 125000, cantidad: 2, porMetodo: {}, cobros: [] },
    ganancias: (mes) => ({
      mes, desde: `${mes}-01`, hasta: `${mes}-28`, enCurso: false, reparaciones: 3, total: 300000, costoRepuestos: 50000,
      ganancia: 250000, sinCosto: [], anterior: null, comparacion: null, sinComparacion: 'SIN_MES_ANTERIOR',
    }),
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/numeros/cobros?externo=1');

  await expect(page.getByRole('tablist', { name: 'Secciones de Números' }).getByRole('tab')).toHaveCount(3);
  const cobros = page.getByRole('tab', { name: 'Cobros' });
  const ganancias = page.getByRole('tab', { name: 'Ganancias' });
  await expect(cobros).toHaveAttribute('aria-selected', 'true');
  await expect(cobros).toContainText('125.000');
  await expect(ganancias).toContainText('300.000');
  await expect(ganancias).toContainText('250.000');
  await expect(page.getByText('Cobrado es lo que entró en el período; Total trabajado son las reparaciones entregadas, se hayan cobrado o no. Las ventas de mostrador van aparte: su ganancia en Ganancias y el detalle en Productos.')).toBeVisible();

  // The totals live only in the cards: the tab body keeps the count, the dates and the detail.
  await expect(page.getByText('Cobrado en el período')).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Resumen de cobros' })).toContainText('2 cobros');

  await ganancias.click();
  await expect(page).toHaveURL(/\/numeros\/ganancias\?externo=1$/);
  await expect(ganancias).toHaveAttribute('aria-selected', 'true');
  const resumen = page.getByRole('region', { name: 'Resumen del mes' });
  await expect(resumen).toContainText('Trabajos entregados');
  await expect(resumen).toContainText('Costo de repuestos');
  await expect(resumen.getByText('Total trabajado')).toHaveCount(0);
  await expect(resumen.getByText('Ganancia', { exact: true })).toHaveCount(0);
});
