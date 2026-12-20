import { test, expect } from '@playwright/test';
import { mockApi, seedAuth } from './helpers';

const suscripcionFree = {
  plan: 'FREE',
  estado: 'ACTIVA',
  fechaInicio: null,
  fechaFinTrial: null,
  proximoCobro: null,
  reparacionesEsteMes: 0,
  limiteReparacionesMes: 25,
  funciones: { inventario: false, cobros: false, empleadosMultiples: false },
  soloLectura: true,
};

test('solo lectura: Inventario se ve con el aviso, bloquea las altas con su motivo y lleva a planes', async ({ page, context }) => {
  await seedAuth(context);
  await mockApi(page, { suscripcion: suscripcionFree });

  await page.goto('/inventario');

  // Ya no se reemplaza el listado por una pantalla de upsell.
  await expect(page.getByRole('heading', { name: /inventario es una función pro/i })).toHaveCount(0);
  await expect(page.getByRole('note').filter({ hasText: 'Inventario es PRO. Podés ver lo cargado' })).toBeVisible();
  await expect(page.getByRole('button', { name: /nuevo artículo/i })).toHaveAttribute('aria-disabled', 'true');
  // aria-disabled keeps it clickable for users so it can explain why; Playwright needs force.
  await page.getByRole('button', { name: /nuevo artículo/i }).click({ force: true });
  // The banner is the explanation: the click adds no second line.
  await expect(page.getByRole('status').filter({ hasText: /PRO/ })).toHaveCount(0);
  await expect(page.getByText('Inventario es PRO', { exact: false })).toHaveCount(1);

  await page.getByRole('link', { name: /ver planes pro/i }).click();
  await expect(page).toHaveURL(/\/planes/);
});

test('solo lectura: Cobros muestra la caja con el aviso y los datos de cobro sin edición', async ({ page, context }) => {
  await seedAuth(context);
  await mockApi(page, { suscripcion: suscripcionFree });

  await page.goto('/numeros/cobros');

  await expect(page.getByRole('heading', { name: /cobros es una función pro/i })).toHaveCount(0);
  await expect(page.getByRole('note').filter({ hasText: 'Cobros es PRO. Podés ver lo cargado' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Resumen de cobros' }).getByText('Por método')).toBeVisible();
  await expect(page.getByRole('link', { name: /ver planes pro/i })).toBeVisible();
});

test('gating TRIAL: habilita la experiencia PRO aunque el plan nominal sea FREE', async ({ page, context }) => {
  await seedAuth(context);
  await mockApi(page);

  await page.goto('/inventario');
  await expect(page.getByRole('button', { name: /nuevo artículo/i })).toBeVisible();
  await expect(page.getByRole('heading', { name: /inventario es una función pro/i })).toHaveCount(0);

  await page.goto('/numeros/cobros');
  await expect(page.getByRole('region', { name: 'Resumen de cobros' }).getByText('Por método')).toBeVisible();
  await expect(page.getByRole('heading', { name: /cobros es una función pro/i })).toHaveCount(0);
});
