import { expect, test, type Page } from '@playwright/test';
import { mockApi, seedAuth } from './helpers';

const BASE = {
  enCurso: false,
  reparaciones: 12,
  total: 900_000,
  costoRepuestos: 310_000,
  ganancia: 590_000,
  sinCosto: [],
};

const ganancias = (mes: string, rango?: { desde: string; hasta: string }) => (rango
  ? { ...BASE, mes: null, ...rango, anterior: null, comparacion: null, sinComparacion: 'RANGO' }
  : {
    ...BASE,
    mes,
    desde: `${mes}-01`,
    hasta: `${mes}-28`,
    anterior: null,
    comparacion: null,
    sinComparacion: 'INFLACION_PENDIENTE',
  });

const expectNoHorizontalOverflow = async (page: Page) => {
  const { clientWidth, scrollWidth } = await page.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
};

test.beforeEach(async ({ page, context }) => {
  await seedAuth(context);
  // Fecha fija: el último día elegible y los dos meses que abre el calendario no dependen del día en que corra.
  await page.clock.setFixedTime(new Date('2026-12-19T15:00:00Z'));
  await mockApi(page, { ganancias });
});

test('ganancias: elige un rango en el calendario de dos meses y vuelve al mes', async ({ page }) => {
  await page.goto('/numeros/ganancias?mes=2026-11');
  await expect(page.getByRole('heading', { name: 'Noviembre 2026' })).toBeVisible();

  await page.getByRole('button', { name: 'Período: Elegí las fechas', exact: true }).click();
  const panel = page.getByRole('dialog', { name: 'Período', exact: true });
  await expect(panel).toBeVisible();
  // Noviembre y diciembre lado a lado; hoy es el último día elegible.
  await expect(panel.getByRole('grid')).toHaveCount(2);
  const future = panel.getByRole('button', { name: /20 de diciembre de 2026/ });
  await expect(future).toBeDisabled();
  await future.click({ force: true });
  await expect(panel.getByText('Elegí el día inicial y el final.')).toBeVisible();

  await panel.getByRole('button', { name: /^martes, 3 de noviembre de 2026/ }).click();
  await expect(panel.getByText('Elegí el día final')).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Aplicar', exact: true })).toBeDisabled();
  await panel.getByRole('button', { name: /^viernes, 20 de noviembre de 2026/ }).click();
  await expect(panel.getByText('18 días: 3 nov – 20 nov 2026')).toBeVisible();

  const bounds = await panel.boundingBox();
  const viewport = page.viewportSize();
  expect(bounds && viewport && bounds.x >= 0 && bounds.x + bounds.width <= viewport.width).toBe(true);

  await panel.getByRole('button', { name: 'Aplicar', exact: true }).click();
  await expect(panel).toBeHidden();
  await expect(page.getByRole('heading', { name: '3 nov – 20 nov 2026' })).toBeVisible();
  await expect(page).toHaveURL(/\/numeros\/ganancias\?desde=2026-11-03&hasta=2026-11-20$/);
  await expect(page.getByRole('region', { name: 'Contra la inflación' }))
    .toContainText('La comparación con el mes anterior y la inflación se ve eligiendo un mes entero.');
  await expectNoHorizontalOverflow(page);

  await page.getByRole('button', { name: 'Volver al mes', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Noviembre 2026' })).toBeVisible();
  await expect(page).toHaveURL(/\/numeros\/ganancias\?mes=2026-11$/);
});

test('ganancias: Escape cierra el calendario sin cambiar el período', async ({ page }) => {
  await page.goto('/numeros/ganancias?mes=2026-11');
  const trigger = page.getByRole('button', { name: 'Período: Elegí las fechas', exact: true });
  await trigger.click();
  const panel = page.getByRole('dialog', { name: 'Período', exact: true });
  await panel.getByRole('button', { name: /^martes, 3 de noviembre de 2026/ }).click();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(page.getByRole('heading', { name: 'Noviembre 2026' })).toBeVisible();
  await expect(page).toHaveURL(/\/numeros\/ganancias\?mes=2026-11$/);
});

test('ganancias: "¿Qué incluye?" abre la explicación y se cierra con Escape y con un clic afuera', async ({ page }) => {
  await page.goto('/numeros/ganancias?mes=2026-11');
  await expect(page.getByRole('complementary')).toHaveCount(0);
  const trigger = page.getByRole('button', { name: '¿Qué incluye Ganancias?', exact: true });
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');

  await trigger.click();
  const note = page.getByRole('note', { name: 'Qué cuenta Ganancias' });
  await expect(note).toBeVisible();
  await expect(note).toContainText('no el dinero cobrado');
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');

  await page.keyboard.press('Escape');
  await expect(note).toBeHidden();
  await expect(trigger).toBeFocused();

  await trigger.click();
  await expect(note).toBeVisible();
  await page.getByRole('heading', { name: 'Noviembre 2026' }).click();
  await expect(note).toBeHidden();
});

test('ganancias: flecha, mes, flecha y selector de período van en una fila, y la flecha apagada explica por qué', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 800 });
  await page.goto('/numeros/ganancias');
  await expect(page.getByRole('heading', { name: 'Diciembre 2026' })).toBeVisible();

  const anterior = page.getByRole('button', { name: /^Mes anterior/ });
  const siguiente = page.getByRole('button', { name: 'Mes siguiente', exact: true });
  const periodo = page.getByRole('button', { name: /^Período/ });
  const [a, s, p] = await Promise.all([anterior.boundingBox(), siguiente.boundingBox(), periodo.boundingBox()]);
  expect(Math.abs(a!.y - s!.y)).toBeLessThan(4);
  expect(Math.abs(s!.y - p!.y)).toBeLessThan(4);
  expect(p!.x).toBeGreaterThan(s!.x);
  expect(p!.x - (s!.x + s!.width)).toBeLessThan(40);

  await expect(siguiente).toBeDisabled();
  await expect(siguiente).toHaveAccessibleDescription('Diciembre es el mes en curso: todavía no hay un mes siguiente.');
  await siguiente.locator('..').hover();
  await expect(page.getByRole('tooltip')).toHaveText('Diciembre es el mes en curso: todavía no hay un mes siguiente.');
  await expect(page.locator('p', { hasText: 'Diciembre es el mes en curso' })).toHaveCount(0);

  await page.setViewportSize({ width: 320, height: 700 });
  await expect(periodo).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('ganancias: pregunta si estimar la inflación pendiente, la usa y se puede dejar de estimar', async ({ page }) => {
  const pedidos: string[] = [];
  await mockApi(page, {
    ganancias: (mes, _rango, estimada) => ({
      ...BASE,
      mes,
      desde: `${mes}-01`,
      hasta: `${mes}-30`,
      anterior: null,
      comparacion: estimada
        ? {
          inflacion: 2.3,
          estimada: true,
          inflacionDe: '2026-10',
          total: { anteriorAjustado: 812000, variacionReal: 10.8 },
          ganancia: { anteriorAjustado: 507500, variacionReal: 16.3 },
        }
        : null,
      sinComparacion: estimada ? null : 'INFLACION_PENDIENTE',
      estimacionDisponible: estimada ? null : { mes: '2026-10', inflacion: 2.3 },
    }),
  });
  await page.route('**/api/ganancias**', (route) => { pedidos.push(route.request().url()); return route.fallback(); });
  await page.goto('/numeros/ganancias?mes=2026-11');
  const tarjeta = page.getByRole('region', { name: 'Contra la inflación' });
  await expect(tarjeta).toContainText('La inflación de noviembre todavía no se publicó. ¿Querés estimarla con la de octubre (2,3 %)?');

  await tarjeta.getByRole('button', { name: 'Usar la de octubre' }).click();
  await expect(tarjeta).toContainText('Estimado con la inflación de octubre (2,3 %). Se reemplaza cuando se publique la de noviembre.');
  await expect(tarjeta).toContainText('Le ganaste a la inflación');
  expect(pedidos.some((url) => url.includes('inflacionEstimada=true'))).toBe(true);

  await page.reload();
  await expect(tarjeta).toContainText('Estimado con la inflación de octubre');

  await tarjeta.getByRole('button', { name: 'No estimar' }).click();
  await expect(tarjeta.getByRole('button', { name: 'Usar la de octubre' })).toBeVisible();
});

test('módulos: cada página tiene su "¿Qué incluye?"', async ({ page }) => {
  for (const [ruta, titulo] of [
    ['/dashboard', 'Qué muestra Inicio'],
    ['/reparaciones', 'Qué muestra Reparaciones'],
    ['/clientes', 'Qué muestra Clientes'],
    ['/equipos', 'Qué muestra Equipos'],
    ['/repuestos', 'Qué muestra Repuestos'],
    ['/numeros/cobros', 'Qué muestra Números'],
  ] as const) {
    await page.goto(ruta);
    await page.getByRole('button', { name: '¿Qué incluye?' }).click();
    await expect(page.getByRole('note', { name: titulo })).toBeVisible();
  }
});
