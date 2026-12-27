import { test, expect } from '@playwright/test';
import { futureToken, mockApi, openAccountMenu, seedAuth } from './helpers';

const oferta = { precioMensual: 12345.67, moneda: 'ARS', contratacionDisponible: false };
const free = {
  plan: 'FREE', estado: 'ACTIVA', fechaInicio: null, fechaFinTrial: null, proximoCobro: null,
  reparacionesEsteMes: 7, limiteReparacionesMes: 37,
  funciones: { inventario: false, cobros: false, empleadosMultiples: false },
  ofertaPro: oferta,
};

test('planes: muestra precio del servicio y altas apagadas sin iniciar checkout en móvil', async ({ page, context }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seedAuth(context);
  await mockApi(page, { suscripcion: free });
  const checkoutRequests: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/api/pagos/suscripcion')) {
      checkoutRequests.push(request.url());
    }
  });

  await page.goto('/planes');
  await expect(page.getByText(/12\.345,67/)).toBeVisible();
  await expect(page.getByText('Plan gratis activo', { exact: true })).toBeVisible();
  // Con las altas apagadas el botón queda bloqueado y la razón se ve en pantalla.
  await expect(page.getByRole('button', { name: /suscribirme|activar pro|reactivar pro|contratar pro/i })).toHaveAttribute('aria-disabled', 'true');
  await expect(page.getByText(/contratación.*no está disponible/i).first()).toBeVisible();
  expect(checkoutRequests).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const capture = testInfo.outputPath('planes-movil-altas-apagadas.png');
  await page.screenshot({ path: capture, fullPage: true, animations: 'disabled' });
  await testInfo.attach('planes-movil-altas-apagadas', { path: capture, contentType: 'image/png' });
});

test('planes: el empleado consulta el precio y no inicia ni cancela suscripciones', async ({ page, context }, testInfo) => {
  await seedAuth(context, futureToken('ROLE_USER'), 'empleado@synthetic.invalid');
  await mockApi(page, {
    suscripcion: { ...free, ofertaPro: { ...oferta, contratacionDisponible: true } },
    perfil: {
      usuario: { id: 2, username: 'Empleado de prueba', email: 'empleado@synthetic.invalid', role: 'USER', emailVerificado: true },
      taller: { id: 1, nombre: 'Taller de prueba', telefono: '1100000000' },
    },
  });
  const paymentRequests: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().includes('/api/pagos/')) paymentRequests.push(request.url());
  });

  await page.goto('/planes');
  await expect(page.getByText(/12\.345,67/)).toBeVisible();
  await expect(page.getByRole('button', { name: /suscribirme|activar pro|reactivar pro|contratar pro|cancelar renovación/i })).toHaveCount(0);
  await expect(page.getByText('La suscripción la gestiona el titular del taller.', { exact: true })).toBeVisible();
  // The plan link lives in the account menu on desktop (it replaced the sidebar plan block).
  await openAccountMenu(page);
  await expect(page.getByRole('link', { name: /ver opciones pro/i })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /ver plan del taller/i })).toBeVisible();
  expect(paymentRequests).toEqual([]);
  const capture = testInfo.outputPath('planes-empleado.png');
  await page.screenshot({ path: capture, fullPage: true, animations: 'disabled' });
  await testInfo.attach('planes-empleado', { path: capture, contentType: 'image/png' });
});

test('planes: ADMIN contrata una vez y el retorno confirma sólo con un GET PRO, incluso tras el timeout', async ({ page, context, baseURL }) => {
  await seedAuth(context);
  await page.clock.install();
  await mockApi(page, { suscripcion: { ...free, ofertaPro: { ...oferta, contratacionDisponible: true } } });
  let checkouts = 0;
  await page.route('**/api/pagos/suscripcion', (route) => {
    expect(route.request().method()).toBe('POST');
    checkouts++;
    // Retorno sintético local: no se navega ni se llama al proveedor de pagos.
    return route.fulfill({ json: { preapprovalId: 'synthetic-b', initPoint: `${baseURL}/suscripcion/resultado` } });
  });

  await page.goto('/planes');
  await page.getByRole('button', { name: /suscribirme a pro/i }).click();
  await expect(page).toHaveURL(/\/suscripcion\/resultado$/);
  await expect(page.getByRole('heading', { name: /confirmando tu suscripción/i })).toBeVisible();
  await expect(page.getByRole('heading', { name: /ya es pro|está activo/i })).toHaveCount(0);
  expect(checkouts).toBe(1);

  await page.clock.fastForward(60_000);
  await expect(page.getByRole('heading', { name: 'Todavía no pudimos confirmarlo' })).toBeVisible();
  await expect(page.getByText(/si mercado pago te cobró/i)).toBeVisible();
  await expect(page.getByText(/escribí a soporte con la fecha del pago/i)).toBeVisible();
  await expect(page.getByRole('heading', { name: /ya es pro|está activo/i })).toHaveCount(0);
  // Una lectura posterior confirma la suscripción; la URL de retorno no lo hace.
  await page.route('**/api/suscripcion', (route) => route.fulfill({ json: {
    ...free, plan: 'PRO', limiteReparacionesMes: null,
    funciones: { inventario: true, cobros: true, empleadosMultiples: true },
  } }));
  await page.getByRole('button', { name: 'Reintentar' }).click();
  await expect(page.getByRole('heading', { name: '¡Tu taller ya es PRO!' })).toBeVisible();
  await expect(page.getByRole('link', { name: /^Inventario Tu stock/ })).toHaveAttribute('href', '/inventario');
  expect(checkouts).toBe(1);
});

test('planes: apagar altas no impide cancelar PRO ni quita capacidades antes de confirmar', async ({ page, context }) => {
  await seedAuth(context);
  await mockApi(page);
  let current = {
    ...free, plan: 'PRO', limiteReparacionesMes: null as number | null,
    funciones: { inventario: true, cobros: true, empleadosMultiples: true },
  };
  await page.route('**/api/suscripcion', (route) => route.fulfill({ json: current }));
  let cancellations = 0;
  let checkouts = 0;
  await page.route('**/api/pagos/suscripcion', (route) => {
    checkouts++;
    return route.fulfill({ status: 500, json: { message: 'No debía iniciar una contratación' } });
  });
  await page.route('**/api/pagos/suscripcion/cancelar', (route) => {
    expect(route.request().method()).toBe('POST');
    cancellations++;
    current = { ...free };
    return route.fulfill({ json: current });
  });

  await page.goto('/planes');
  await expect(page.getByText('Plan PRO activo', { exact: true })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: /inventario/i })).toBeVisible();
  await page.getByRole('button', { name: 'Cancelar renovación', exact: true }).click();
  expect(cancellations).toBe(0);
  const dialog = page.getByRole('dialog', { name: 'Cancelar renovación' });
  await expect(dialog).not.toContainText('backend');
  await dialog.getByRole('button', { name: 'Cancelar renovación', exact: true }).click();
  await expect(page.getByText('Plan gratis activo', { exact: true })).toBeVisible();
  expect(cancellations).toBe(1);
  expect(checkouts).toBe(0);
});

test('planes: renovar cancelado conserva PRO pagado y sólo el servidor confirma FREE al vencer', async ({ page, context }) => {
  await seedAuth(context);
  await page.clock.install();
  await mockApi(page);
  const deadline = new Date(Date.now() + 60_000).toISOString();
  let current = {
    ...free, plan: 'PRO', limiteReparacionesMes: null as number | null,
    funciones: { inventario: true, cobros: true, empleadosMultiples: true },
    accesoProHasta: deadline, renovacionCancelada: false,
  };
  let reads = 0;
  await page.route('**/api/suscripcion', route => { reads++; return route.fulfill({ json: current }); });
  let cancellations = 0;
  await page.route('**/api/pagos/suscripcion/cancelar', route => {
    expect(route.request().method()).toBe('POST'); cancellations++;
    current = { ...current, renovacionCancelada: true };
    return route.fulfill({ json: current });
  });
  const checkoutRequests: string[] = [];
  page.on('request', request => {
    if (request.method() === 'POST' && request.url().endsWith('/api/pagos/suscripcion')) checkoutRequests.push(request.url());
  });
  await page.goto('/planes');
  await page.getByRole('button', { name: 'Cancelar renovación', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Cancelar renovación' });
  await expect(dialog).toContainText('Seguís con PRO hasta el');
  await dialog.getByRole('button', { name: 'Cancelar renovación', exact: true }).click();
  await expect(page.getByText('Plan PRO activo', { exact: true })).toBeVisible();
  await expect(page.getByText(/Renovación cancelada\. Seguís con PRO hasta el/).first()).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: /inventario/i })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cancelar renovación', exact: true })).toHaveCount(0);
  const initialReads = reads;
  current = { ...current, ...free, soloLectura: true, accesoProHasta: deadline, renovacionCancelada: true };
  await page.clock.fastForward(60_001);
  await expect(page.getByText('Plan gratis activo', { exact: true })).toBeVisible();
  // Sin PRO inventario y cobros siguen a la vista, solo para consultar.
  await expect(page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: /inventario/i })).toBeVisible();
  expect(reads).toBe(initialReads + 1);
  expect(cancellations).toBe(1); expect(checkoutRequests).toEqual([]);
});

test('planes: una suscripción en pausa se cancela desde el teléfono y recién ahí se ofrece contratar', async ({ page, context }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seedAuth(context);
  await mockApi(page);
  const fundador = { precioMensual: 14900, moneda: 'ARS', contratacionDisponible: true, precioDespues: 24900, mesesPromocion: 6 };
  const libre = { ...free, limiteReparacionesMes: 25, soloLectura: true, ofertaPro: fundador, renovacion: null };
  let current: Record<string, unknown> = {
    ...libre, plan: 'PRO', estado: 'VENCIDA',
    renovacion: { estado: 'PAUSADA', precioMensual: 24900, moneda: 'ARS', precioDespues: null, cobrosPromocionRestantes: null },
  };
  await page.route(/\/api\/suscripcion(?:[/?]|$)/, (route) => route.fulfill({ json: current }));
  await page.route('**/api/pagos/suscripcion/cancelar', (route) => {
    current = libre;
    return route.fulfill({ json: current });
  });

  await page.goto('/planes');
  await expect(page.getByText(/Está en pausa en Mercado Pago/)).toBeVisible();
  await expect(page.getByRole('button', { name: /contratar pro|suscribirme/i })).toHaveCount(0);
  await page.getByRole('button', { name: 'Cancelar suscripción', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Cancelar suscripción' });
  await expect(dialog).toContainText('podés volver a contratar PRO cuando quieras');
  await dialog.getByRole('button', { name: 'Cancelar suscripción', exact: true }).click();

  await expect(page.getByRole('button', { name: 'Suscribirme a PRO' })).toBeEnabled();
  await expect(page.getByText(/Precio de fundador durante 6 meses\. Después, \$\s24\.900 por mes\./)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const capture = testInfo.outputPath('planes-precio-fundador.png');
  await page.screenshot({ path: capture, fullPage: true, animations: 'disabled' });
  await testInfo.attach('planes-precio-fundador', { path: capture, contentType: 'image/png' });
});

test('planes: con la renovación cancelada se vuelve a activar desde el teléfono sabiendo cuándo se cobra', async ({ page, context }, testInfo) => {
  await page.setViewportSize({ width: 393, height: 660 });
  await seedAuth(context);
  await mockApi(page, {
    suscripcion: {
      ...free, plan: 'PRO', limiteReparacionesMes: null, renovacion: null, renovacionCancelada: true,
      accesoProHasta: '2030-01-27T15:00:00Z',
      funciones: { inventario: true, cobros: true, ventas: true, empleadosMultiples: true },
      ofertaPro: { precioMensual: 14900, moneda: 'ARS', contratacionDisponible: true, precioDespues: 24900, mesesPromocion: 5 },
    },
  });
  let altas = 0;
  await page.route('**/api/pagos/suscripcion', (route) => {
    altas++;
    return route.fulfill({ json: { preapprovalId: 'pre-2', initPoint: 'https://www.mercadopago.com.ar/subscriptions/checkout?preapproval_id=pre-2' } });
  });
  await page.route('https://www.mercadopago.com.ar/**', (route) => route.fulfill({ contentType: 'text/html', body: '<h1>Mercado Pago</h1>' }));

  await page.goto('/planes');
  const reactivar = page.getByRole('button', { name: 'Volver a activar la renovación' });
  await expect(reactivar).toBeEnabled();
  await expect(page.getByText(/Hoy no se te cobra nada: el próximo cobro es el 27\/01\/2030, de \$\s14\.900/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const capture = testInfo.outputPath('planes-reactivar.png');
  await reactivar.evaluate((boton) => boton.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: capture, animations: 'disabled' });
  await testInfo.attach('planes-reactivar', { path: capture, contentType: 'image/png' });

  await reactivar.click();
  await expect(page.getByRole('heading', { name: 'Mercado Pago' })).toBeVisible();
  expect(altas).toBe(1);
});
