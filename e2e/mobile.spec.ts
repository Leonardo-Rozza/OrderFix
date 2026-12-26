import { test, expect, type Locator, type Page } from '@playwright/test';
import { defaultPerfil, futureToken, inicioHeading, mockApi, seedAuth, themeToggle } from './helpers';

const PRO_SUSCRIPCION = {
  plan: 'PRO',
  estado: 'ACTIVA',
  fechaInicio: '2026-01-01',
  fechaFinTrial: null,
  proximoCobro: null,
  reparacionesEsteMes: 1,
  limiteReparacionesMes: null,
  funciones: { inventario: true, cobros: true, empleadosMultiples: true },
};

const CLIENTE = {
  id: 1,
  nombre: 'Ana',
  apellido: 'Gómez',
  telefono: '1155550000',
  email: 'ana@example.com',
  direccion: 'Calle 123',
  equiposCount: 1,
  reparacionesCount: 1,
  ultimaVisita: '2026-08-01',
};

const EQUIPO = {
  id: 1,
  marca: 'Apple',
  modelo: 'iPhone 13',
  imei: null,
  color: 'Negro',
  descripcion: null,
  clienteId: 1,
  clienteNombre: 'Ana',
  clienteApellido: 'Gómez',
  clienteTelefono: '1155550000',
  reparacionesCount: 1,
};

const ARTICULO = {
  id: 1,
  nombre: 'Pantalla de prueba',
  descripcion: 'OLED',
  sku: 'P-001',
  precio: 50_000,
  costo: 30_000,
  stock: 4,
  stockMinimo: 1,
  activo: true,
  stockBajo: false,
};

const REPARACION_ACTIVA = {
  id: 1,
  equipoId: 1,
  descripcionProblema: 'Pantalla rota',
  estado: 'EN_PROCESO',
  precioEstimado: 50_000,
  precioFinal: null,
  fechaIngreso: '2026-08-01',
  fechaEstimadaEntrega: '2026-08-05',
  fechaEntrega: null,
  numeroOrden: 'ORD-2026-0001',
  equipoMarca: 'Apple',
  equipoModelo: 'iPhone 13',
  clienteId: 1,
  clienteNombre: 'Ana',
  clienteApellido: 'Gómez',
  clienteTelefono: '1155550000',
  total: 50_000,
  cobrado: 10_000,
  saldo: 40_000,
  excedente: 0,
  requiereRevision: false,
  estadoPago: 'PARCIAL',
};

const SMOKE_DATA = {
  suscripcion: PRO_SUSCRIPCION,
  // El detalle por defecto es una orden entregada (cerrada): para abrir los formularios hace falta una activa.
  reparacionDetalle: { estado: 'EN_PROCESO', fechaEntrega: null },
  clientes: [CLIENTE],
  equipos: [EQUIPO],
  articulos: [ARTICULO],
  reparaciones: [REPARACION_ACTIVA],
  repuestosReparacion: [],
  presupuestos: [],
  usuarios: [
    { id: 1, username: 'Admin', email: 'admin@mvgr.com', role: 'ADMIN', active: true },
  ],
  cobros: {
    total: 50_000,
    cobrado: 10_000,
    saldo: 40_000,
    excedente: 0,
    requiereRevision: false,
    pagado: false,
    cobros: [],
  },
};

const expectNoHorizontalOverflow = async (page: Page) => {
  const metrics = await page.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth);
};

const editableMetrics = async (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((elements) =>
    elements.flatMap((element) => {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      const visible =
        rect.width > 0 &&
        rect.height > 0 &&
        element.getClientRects().length > 0 &&
        style.display !== 'none' &&
        style.visibility !== 'hidden' &&
        !element.closest('[hidden], [aria-hidden="true"]');
      if (!visible) return [];
      return [{
        tag: element.tagName.toLowerCase(),
        id: element.id,
        type: element.getAttribute('type'),
        name: element.getAttribute('aria-label') ?? element.getAttribute('name') ?? element.id,
        fontSize: Number.parseFloat(getComputedStyle(element).fontSize),
        height: rect.height,
        width: rect.width,
      }];
    }),
  );

const controlDescription = (control: Awaited<ReturnType<typeof editableMetrics>>[number]) =>
  `${control.tag}${control.id ? `#${control.id}` : ''}${control.type ? `[type=${control.type}]` : ''}${
    control.name ? ` (${control.name})` : ''
  }`;

const expectTouchSized = (control: Awaited<ReturnType<typeof editableMetrics>>[number]) => {
  const description = controlDescription(control);
  expect(Math.round(control.height), `${description} debe medir al menos 44px de alto`).toBeGreaterThanOrEqual(44);
};

const expectEditableControls = async (dialog: Locator) => {
  const selector =
    'input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="hidden"]), textarea, select';
  const controls = await dialog.locator(selector).evaluateAll((elements) =>
    elements.flatMap((element) => {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      const visible =
        rect.width > 0 &&
        rect.height > 0 &&
        element.getClientRects().length > 0 &&
        style.display !== 'none' &&
        style.visibility !== 'hidden' &&
        !element.closest('[hidden], [aria-hidden="true"]');
      if (!visible) return [];
      return [{
        tag: element.tagName.toLowerCase(),
        id: element.id,
        type: element.getAttribute('type'),
        name: element.getAttribute('aria-label') ?? element.getAttribute('name') ?? element.id,
        fontSize: Number.parseFloat(style.fontSize),
        height: rect.height,
        width: rect.width,
      }];
    }),
  );

  expect(controls.length, 'el formulario debe exponer al menos un campo editable visible').toBeGreaterThan(0);
  for (const control of controls) {
    expectTouchSized(control);
    expect(control.fontSize, `${controlDescription(control)} debe usar texto de 16px para evitar zoom`).toBeGreaterThanOrEqual(16);
  }
};

const expectDialogButtons = async (dialog: Locator) => {
  const buttons = await dialog.locator('button').evaluateAll((elements) =>
    elements.flatMap((element) => {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      const visible =
        rect.width > 0 &&
        rect.height > 0 &&
        element.getClientRects().length > 0 &&
        style.display !== 'none' &&
        style.visibility !== 'hidden' &&
        !element.closest('[hidden], [aria-hidden="true"]');
      if (!visible) return [];
      return [{
        name: element.getAttribute('aria-label') ?? element.textContent?.trim() ?? '',
        height: rect.height,
        width: rect.width,
      }];
    }),
  );

  expect(buttons.length, 'el diálogo debe exponer acciones visibles').toBeGreaterThan(0);
  for (const button of buttons) {
    expect(Math.round(button.height), `botón “${button.name}” debe medir al menos 44px de alto`).toBeGreaterThanOrEqual(44);
    expect(Math.round(button.width), `botón “${button.name}” debe medir al menos 44px de ancho`).toBeGreaterThanOrEqual(44);
  }
};

interface DialogAudit {
  title: string | RegExp;
  cta: string | RegExp;
}

const expectMobileDialog = async (page: Page, { title, cta }: DialogAudit) => {
  const dialog = page.getByRole('dialog', { name: title, exact: typeof title === 'string' });
  await expect(dialog).toBeVisible();

  const geometry = await dialog.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    const body = element.querySelector<HTMLElement>('[data-modal-body]');
    return {
      top: rect.top,
      right: rect.right,
      bottom: rect.bottom,
      left: rect.left,
      viewportHeight: innerHeight,
      viewportWidth: innerWidth,
      panelClientWidth: element.clientWidth,
      panelScrollWidth: element.scrollWidth,
      bodyClientWidth: body?.clientWidth ?? 0,
      bodyScrollWidth: body?.scrollWidth ?? 0,
    };
  });

  expect(geometry.top).toBeGreaterThanOrEqual(-1);
  expect(geometry.left).toBeGreaterThanOrEqual(-1);
  expect(geometry.bottom).toBeLessThanOrEqual(geometry.viewportHeight + 1);
  expect(geometry.right).toBeLessThanOrEqual(geometry.viewportWidth + 1);
  expect(geometry.panelScrollWidth).toBeLessThanOrEqual(geometry.panelClientWidth + 1);
  expect(geometry.bodyScrollWidth).toBeLessThanOrEqual(geometry.bodyClientWidth + 1);
  await expectNoHorizontalOverflow(page);

  await expectEditableControls(dialog);
  await expectDialogButtons(dialog);

  const primaryAction = dialog.getByRole('button', { name: cta, exact: typeof cta === 'string' });
  await expect(primaryAction).toBeVisible();
  await expect(primaryAction).toBeEnabled();
  const actionBox = await primaryAction.boundingBox();
  expect(actionBox, 'el CTA debe tener una caja visible').not.toBeNull();
  expect(actionBox?.x ?? -1).toBeGreaterThanOrEqual(0);
  expect(actionBox?.y ?? -1).toBeGreaterThanOrEqual(0);
  expect((actionBox?.x ?? 0) + (actionBox?.width ?? 0)).toBeLessThanOrEqual(geometry.viewportWidth + 1);
  expect((actionBox?.y ?? 0) + (actionBox?.height ?? 0)).toBeLessThanOrEqual(geometry.viewportHeight + 1);

  return dialog;
};

const closeDialog = async (dialog: Locator, expectDiscard = false) => {
  const page = dialog.page();
  const baseLayer = page.locator('[data-modal-layer="base"]');
  const discardDialog = page.getByRole('dialog', {
    name: '¿Descartar los cambios?',
    exact: true,
  });

  await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click();

  if (expectDiscard) {
    await expect(discardDialog).toBeVisible();
    await discardDialog.getByRole('button', { name: 'Descartar cambios', exact: true }).click();
  }

  await expect(discardDialog).toHaveCount(0);
  await expect(baseLayer).toHaveCount(0);
};

const openAuditAndClose = async (page: Page, trigger: Locator, audit: DialogAudit) => {
  await expect(trigger).toBeVisible();
  await trigger.click();
  const dialog = await expectMobileDialog(page, audit);
  await closeDialog(dialog);
};

test('identidad móvil: conserva el taller accesible, no desborda y usa objetivos táctiles', async ({ page, context }) => {
  const tallerLargo = 'Servicio Técnico Integral del Centro, Zona Norte, Zona Sur, Parque Industrial y todas sus Sucursales Asociadas de la Región Metropolitana';
  await seedAuth(context);
  await mockApi(page, {
    perfil: {
      usuario: {
        id: 9,
        username: 'Juan Pérez',
        email: 'cuenta.distinta@ordenfix.com',
        role: 'USER',
        emailVerificado: true,
      },
      taller: {
        id: 4,
        nombre: tallerLargo,
        telefono: '1155550011',
      },
    },
  });

  await page.goto('/dashboard');

  await expect(page.getByRole('heading', { name: inicioHeading })).toBeVisible();
  const tallerNavbar = page.locator('header').getByTitle(tallerLargo);
  await expect(tallerNavbar).toBeVisible();
  await expect(tallerNavbar).toHaveAttribute('aria-label', `Taller: ${tallerLargo}`);
  await expect(page.locator('header').getByRole('link', {
    name: `OrdenFix — Taller ${tallerLargo} — Ir al inicio`,
  })).toBeVisible();

  const truncation = await tallerNavbar.evaluate((element) => ({
    clientWidth: element.clientWidth,
    scrollWidth: element.scrollWidth,
  }));
  expect(truncation.scrollWidth).toBeGreaterThan(truncation.clientWidth);
  await expectNoHorizontalOverflow(page);

  for (const [buttonName, button] of [
    ['Tema', themeToggle(page)],
    ['Cerrar sesión', page.getByRole('button', { name: 'Cerrar sesión' })],
  ] as const) {
    const box = await button.boundingBox();
    expect(box, `${buttonName} debe tener una caja visible`).not.toBeNull();
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  }
});

test('identidad móvil: el perfil remoto falla cerrado y se recupera con texto largo sin overflow', async ({ page, context }) => {
  const emailPrefix = 'administracioncentralreparacionesordenfixsucursaleszonanorte2026';
  const fallbackEmail = `${emailPrefix}@ordenfix.com`;
  let perfilRequests = 0;
  let profileAvailable = false;
  let operationalRequests = 0;

  await seedAuth(context, futureToken('ROLE_USER'), fallbackEmail);
  await mockApi(page);
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (path === '/api/dashboard' || path === '/api/suscripcion') operationalRequests++;
  });
  await page.route('http://localhost:8080/api/perfil', async (route) => {
    perfilRequests += 1;
    if (!profileAvailable) return route.fulfill({ status: 500, json: { message: 'Perfil temporalmente no disponible' } });
    return route.fulfill({ json: {
      accesoTaller: 'OPERATIVE',
      usuario: { id: 1, username: emailPrefix, email: fallbackEmail, role: 'USER', emailVerificado: true },
      taller: { id: 1, nombre: 'Taller recuperado', telefono: null },
    } });
  });

  await page.goto('/dashboard');

  await expect(page.getByText('No pudimos validar tu sesión')).toBeVisible();
  await expect(page.getByRole('heading', { name: inicioHeading })).toHaveCount(0);
  expect(operationalRequests).toBe(0);
  await expectNoHorizontalOverflow(page);
  const retry = page.getByRole('button', { name: 'Reintentar', exact: true });
  await expect(retry).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cerrar sesión' })).toBeVisible();
  const requestsBeforeRetry = perfilRequests;
  profileAvailable = true;
  await retry.click();
  await expect.poll(() => perfilRequests).toBeGreaterThan(requestsBeforeRetry);

  const heading = page.getByRole('heading', { name: inicioHeading });
  await expect(heading).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText(/ en Taller recuperado$/)).toBeVisible();
  await expectNoHorizontalOverflow(page);

  const headingMetrics = await heading.evaluate((element) => ({
    clientWidth: element.clientWidth,
    scrollWidth: element.scrollWidth,
  }));
  expect(headingMetrics.scrollWidth).toBeLessThanOrEqual(headingMetrics.clientWidth);

  await expect(page.getByText('No pudimos validar tu sesión')).toHaveCount(0);
});

test('smoke móvil: todos los formularios críticos respetan viewport, controles y CTA', async ({ page, context }) => {
  test.slow();
  await seedAuth(context);
  await mockApi(page, SMOKE_DATA);

  await test.step('Cliente', async () => {
    await page.goto('/clientes');
    await openAuditAndClose(
      page,
      page.getByRole('button', { name: 'Nuevo cliente', exact: true }),
      { title: 'Nuevo cliente', cta: 'Crear cliente' },
    );
  });

  await test.step('Equipo', async () => {
    await page.goto('/equipos');
    await page.getByRole('button', { name: 'Nuevo equipo', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Nuevo equipo', exact: true });
    await dialog.getByLabel(/^cliente/i).click();
    await dialog.getByRole('option', { name: /ana gómez/i }).click();
    await expectMobileDialog(page, { title: 'Nuevo equipo', cta: 'Crear equipo' });
    await closeDialog(dialog, true);
  });

  await test.step('Artículo y ajuste de stock', async () => {
    await page.goto('/inventario');
    await openAuditAndClose(
      page,
      page.getByRole('button', { name: 'Nuevo artículo', exact: true }),
      { title: 'Nuevo artículo', cta: 'Crear artículo' },
    );
    await openAuditAndClose(
      page,
      page.getByRole('button', { name: 'Ajustar stock', exact: true }),
      { title: /^Ajustar stock · Pantalla de prueba$/, cta: 'Aplicar ajuste' },
    );
  });

  await test.step('Repuesto global', async () => {
    await page.goto('/repuestos');
    await openAuditAndClose(
      page,
      page.getByRole('button', { name: 'Nuevo repuesto', exact: true }),
      { title: 'Nuevo repuesto', cta: 'Crear repuesto' },
    );
  });

  await test.step('Usuario', async () => {
    await page.goto('/usuarios');
    await openAuditAndClose(
      page,
      page.getByRole('button', { name: 'Nuevo empleado', exact: true }),
      { title: 'Nuevo empleado', cta: 'Enviar invitación' },
    );
  });

  await test.step('Formularios desde el detalle de reparación', async () => {
    await page.goto('/reparaciones/1');
    await expect(page.getByText('ORD-2026-0001', { exact: true }).first()).toBeVisible();

    await openAuditAndClose(
      page,
      page.getByRole('button', { name: 'Agregar', exact: true }),
      { title: 'Nuevo repuesto', cta: 'Crear repuesto' },
    );
    await openAuditAndClose(
      page,
      page.getByRole('button', { name: 'Nuevo', exact: true }),
      { title: 'Nuevo presupuesto', cta: 'Crear presupuesto' },
    );
    await openAuditAndClose(
      page,
      page.getByRole('button', { name: 'Registrar cobro', exact: true }),
      { title: 'Registrar cobro', cta: 'Registrar cobro' },
    );
    await openAuditAndClose(
      page,
      page.getByRole('button', { name: 'Reclamo en garantía', exact: true }),
      { title: /^Reclamo en garantía · /, cta: 'Crear reclamo' },
    );
  });
});

test('detalle con excedente: prioriza la revisión sin overflow y bloquea Registrar cobro', async ({ page, context }) => {
  await seedAuth(context);
  const referenciaLarga = `OP-${'9'.repeat(117)}`;
  await mockApi(page, {
    ...SMOKE_DATA,
    reparacionDetalle: {
      ...REPARACION_ACTIVA,
      cobrado: 60_000,
      saldo: 0,
      excedente: 10_000,
      requiereRevision: true,
      estadoPago: 'PAGADO',
    },
    cobros: {
      total: 50_000,
      cobrado: 60_000,
      saldo: 0,
      excedente: 10_000,
      requiereRevision: true,
      pagado: true,
      cobros: [{
        id: 1,
        reparacionId: 1,
        monto: 60_000,
        metodo: 'TRANSFERENCIA',
        referencia: referenciaLarga,
        observaciones: 'Carga histórica',
        fecha: '2026-08-01T12:00:00',
        estado: 'ACTIVO',
        anuladoAt: null,
        anuladoPorNombre: null,
        motivoAnulacion: null,
      }],
    },
  });

  await page.goto('/reparaciones/1');

  const seccion = page.getByRole('region', { name: 'Cobros' });
  await expect(seccion.getByText('Excedente a revisar', { exact: true })).toBeVisible();
  await expect(seccion.getByRole('alert')).toContainText('más que el total actual');
  await expect(seccion.getByRole('button', { name: 'Registrar cobro', exact: true })).toBeDisabled();
  await expect(seccion.getByText(/Referencia:/)).toContainText(referenciaLarga);
  await expectNoHorizontalOverflow(page);

  const viewportWidth = page.viewportSize()?.width ?? 0;
  if (viewportWidth < 640) {
    const headerTargets = await editableMetrics(
      seccion,
      'a[href*="/resumen"], button[title*="excedente"]',
    );
    expect(headerTargets).toHaveLength(2);
    headerTargets.forEach(expectTouchSized);
  }
});

test('anulación de cobro: motivo auditable y responsive sin borrar la historia', async ({ page, context }) => {
  await seedAuth(context);
  const motivoHistorico = `Duplicado-${'motivo'.repeat(35)}`;
  await mockApi(page, {
    ...SMOKE_DATA,
    cobros: {
      total: 50_000,
      cobrado: 10_000,
      saldo: 40_000,
      excedente: 0,
      requiereRevision: false,
      pagado: false,
      cobros: [{
        id: 10,
        reparacionId: 1,
        monto: 10_000,
        metodo: 'TRANSFERENCIA',
        referencia: 'OP-ACTIVA',
        observaciones: 'Seña',
        fecha: '2026-08-20T10:00:00',
        estado: 'ACTIVO',
        anuladoAt: null,
        anuladoPorNombre: null,
        motivoAnulacion: null,
      }, {
        id: 11,
        reparacionId: 1,
        monto: 5_000,
        metodo: 'EFECTIVO',
        referencia: null,
        observaciones: null,
        fecha: '2026-08-19T10:00:00',
        estado: 'ANULADO',
        anuladoAt: '2026-08-21T12:00:00',
        anuladoPorNombre: 'Administrador con un nombre deliberadamente largo para probar el ajuste',
        motivoAnulacion: motivoHistorico,
      }],
    },
  });

  await page.goto('/reparaciones/1');

  const seccion = page.getByRole('region', { name: 'Cobros' });
  await expect(seccion.getByText('Anulado', { exact: true })).toBeVisible();
  await expect(seccion.getByText(`Motivo: ${motivoHistorico}`)).toBeVisible();
  const acciones = seccion.getByRole('button', { name: /Anular cobro de.*10\.000/i });
  await expect(acciones).toHaveCount(1);
  if ((page.viewportSize()?.width ?? 0) < 640) {
    const [accion] = await editableMetrics(seccion, 'button[title="Anular cobro"]');
    expectTouchSized(accion);
  }
  await expectNoHorizontalOverflow(page);

  await acciones.click();
  const dialog = await expectMobileDialog(page, { title: 'Anular cobro', cta: 'Anular cobro' });
  const motivo = dialog.getByLabel('Motivo de anulación');
  await expect(motivo).toBeFocused();
  await motivo.fill('  Corrección por carga duplicada  ');

  const anulacionRequest = page.waitForRequest((request) => (
    request.method() === 'POST'
    && new URL(request.url()).pathname.endsWith('/api/reparaciones/1/cobros/10/anulacion')
  ));
  await dialog.getByRole('button', { name: 'Anular cobro', exact: true }).click();
  const request = await anulacionRequest;
  expect(request.postDataJSON()).toEqual({ motivo: 'Corrección por carga duplicada' });

  await expect(dialog).toHaveCount(0);
  await expect(seccion.getByText('Motivo: Corrección por carga duplicada')).toBeVisible();
  await expect(seccion.getByText('Cobrado').locator('..')).toContainText('$ 0');
  await expect(seccion.getByText('Pendiente de cobro').locator('..')).toContainText('$ 50.000');
  await expectNoHorizontalOverflow(page);
});

test('datos para cobrar: configura referencias y QR autenticado sin overflow', async ({ page, context }) => {
  await seedAuth(context);
  const aliasInicial = `taller.${'alias'.repeat(20)}`;
  const entidadLarga = `Billetera-${'digital'.repeat(15)}`;
  await mockApi(page, {
    ...SMOKE_DATA,
    datosCobro: {
      alias: aliasInicial,
      titular: 'Servicio Técnico Integral del Centro y todas sus sucursales asociadas',
      entidad: entidadLarga,
      mostrarEnResumen: true,
      qrDisponible: true,
      qrVersion: 'sha-e2e-inicial',
    },
  });

  await page.goto('/numeros/cobros');

  await page.getByRole('button', { name: '¿Qué incluye Cobros?' }).click();
  const alcance = page.getByRole('note', { name: 'Qué muestra Cobros' });
  await expect(alcance).toContainText('registrados manualmente');
  await expect(alcance).toContainText('cuenta bancaria o billetera');
  await expect(alcance).toContainText('cuánto salió y la diferencia. No descuenta comisiones');
  const card = page.getByRole('region', { name: 'Datos para cobrar' });
  await expect(card.getByText(aliasInicial)).toBeVisible();
  await expect(card.getByText(entidadLarga)).toBeVisible();
  await expect(card.getByText(/no accede a tu cuenta ni confirma/i)).toBeVisible();
  await expect(card.getByAltText('QR de cobro configurado por el taller')).toHaveAttribute('src', /^blob:/);
  await expectNoHorizontalOverflow(page);

  const configure = card.getByRole('button', { name: 'Configurar' });
  if ((page.viewportSize()?.width ?? 0) < 640) {
    const [metrics] = await editableMetrics(page, 'section[aria-label="Datos para cobrar"] button');
    expectTouchSized(metrics);
  }
  await configure.click();

  const rawDialog = page.getByRole('dialog', { name: 'Configurar datos para cobrar' });
  const alias = rawDialog.getByLabel('Alias');
  await expect(alias).toBeFocused();
  const aliasNuevo = `nuevo.${'cobro'.repeat(20)}`;
  await alias.fill(`  ${aliasNuevo}  `);
  await rawDialog.locator('input[type="file"]').setInputFiles({
    name: 'qr-nuevo.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64',
    ),
  });
  const dialog = await expectMobileDialog(page, {
    title: 'Configurar datos para cobrar',
    cta: 'Guardar cambios',
  });
  await expect(dialog.getByAltText('Vista previa del nuevo QR de cobro')).toHaveAttribute('src', /^blob:/);

  const metadataRequest = page.waitForRequest((request) => (
    request.method() === 'PUT'
    && new URL(request.url()).pathname.endsWith('/api/taller/datos-cobro')
  ));
  const qrRequest = page.waitForRequest((request) => (
    request.method() === 'PUT'
    && new URL(request.url()).pathname.endsWith('/api/taller/datos-cobro/qr')
  ));
  await dialog.getByRole('button', { name: 'Guardar cambios' }).click();
  const [metadata, qr] = await Promise.all([metadataRequest, qrRequest]);

  expect(metadata.postDataJSON()).toMatchObject({ alias: aliasNuevo, mostrarEnResumen: true });
  expect(qr.headers()['content-type']).toContain('multipart/form-data; boundary=');
  expect(qr.postData()).toContain('name="file"');
  expect(qr.postData()).toContain('filename="qr-nuevo.png"');
  await expect(dialog).toHaveCount(0);
  await expect(card.getByText(aliasNuevo)).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('resumen digital: adapta columnas, textos largos, montos y QR sin overflow', async ({ page, context }) => {
  await seedAuth(context);
  const tallerLargo = `Servicio-Técnico-${'SucursalCentral'.repeat(8)}`;
  const clienteLargo = `Ana-${'NombreCompuesto'.repeat(6)}`;
  const modeloLargo = `Modelo-${'EdiciónInternacional'.repeat(6)}`;
  const repuestoLargo = `Módulo-${'PantallaOriginal'.repeat(7)}`;
  const referenciaLarga = `OP-${'9'.repeat(117)}`;
  const aliasLargo = `ordenfix.${'alias'.repeat(20)}`;
  const leyenda = 'Documento informativo. No es factura ni comprobante fiscal y no reemplaza los emitidos por ARCA.';

  await mockApi(page, {
    resumenDigital: {
      reparacionId: 1,
      numeroOrden: 'ORD-2026-0001',
      codigoSeguimiento: 'ABC123',
      fecha: '2026-08-23T10:15:00',
      estado: 'COMPLETADO',
      taller: { nombre: tallerLargo, telefono: '+54 11 5555-1234' },
      cliente: { nombre: clienteLargo, apellido: 'Gómez', telefono: '1155550000' },
      equipo: {
        marca: 'FabricanteInternacional',
        modelo: modeloLargo,
        descripcionProblema: `No-enciende-${'diagnóstico'.repeat(12)}`,
      },
      detalle: {
        repuestos: [{
          nombre: repuestoLargo,
          cantidad: 99,
          precioUnitario: 9_876_543_210.98,
          subtotal: 977_777_777_887.02,
        }],
        manoDeObra: 12_345_678_901.23,
        totalRepuestos: 977_777_777_887.02,
      },
      importes: {
        total: 990_123_456_788.25,
        cobrado: 900_000_000_000,
        saldo: 90_123_456_788.25,
        excedente: 0,
        requiereRevision: false,
        pagado: false,
      },
      pagos: [{
        fecha: '2026-08-22T12:30:00',
        monto: 900_000_000_000,
        metodo: 'TRANSFERENCIA',
        referencia: referenciaLarga,
      }],
      datosCobro: {
        alias: aliasLargo,
        titular: tallerLargo,
        entidad: `Billetera-${'digital'.repeat(15)}`,
        qrDisponible: true,
        qrVersion: 'sha-resumen-mobile',
      },
      documentoFiscal: false,
      leyenda,
      tallerNombre: tallerLargo,
      tallerTelefono: '+54 11 5555-1234',
      clienteNombre: clienteLargo,
      clienteApellido: 'Gómez',
      clienteTelefono: '1155550000',
      equipoMarca: 'FabricanteInternacional',
      equipoModelo: modeloLargo,
      descripcionProblema: `No-enciende-${'diagnóstico'.repeat(12)}`,
      repuestos: [{
        nombre: repuestoLargo,
        cantidad: 99,
        precioUnitario: 9_876_543_210.98,
        subtotal: 977_777_777_887.02,
      }],
      manoDeObra: 12_345_678_901.23,
      totalRepuestos: 977_777_777_887.02,
      total: 990_123_456_788.25,
      cobrado: 900_000_000_000,
      saldo: 90_123_456_788.25,
      excedente: 0,
      requiereRevision: false,
      pagado: false,
    },
    datosCobro: {
      alias: aliasLargo,
      titular: tallerLargo,
      entidad: `Billetera-${'digital'.repeat(15)}`,
      mostrarEnResumen: true,
      qrDisponible: true,
      qrVersion: 'sha-resumen-mobile',
    },
  });

  await page.goto('/reparaciones/1/resumen');

  await expect(page.getByRole('heading', { name: 'Resumen digital de la reparación' })).toBeVisible();
  await expect(page.getByText(tallerLargo).first()).toBeVisible();
  await expect(page.getByText(`Referencia: ${referenciaLarga}`)).toBeVisible();
  await expect(page.getByText(aliasLargo)).toBeVisible();
  await expect(page.getByAltText('QR para pagar la reparación ORD-2026-0001')).toHaveAttribute('src', /^blob:/);
  await expect(page.getByRole('note', { name: 'Documento informativo' })).toContainText('ARCA');
  await expect(page.getByRole('button', { name: /imprimir/i })).toHaveCount(0);
  await expectNoHorizontalOverflow(page);

  const personCards = page
    .getByRole('region', { name: 'Cliente y equipo' })
    .locator(':scope > div > div');
  await expect(personCards).toHaveCount(2);
  const boxes = await personCards.evaluateAll((elements) => elements.map((element) => {
    const rect = element.getBoundingClientRect();
    return { left: rect.left, top: rect.top, width: rect.width };
  }));
  const viewportWidth = page.viewportSize()?.width ?? 0;
  if (viewportWidth < 640) {
    expect(Math.abs(boxes[0].left - boxes[1].left)).toBeLessThanOrEqual(1);
    expect(boxes[1].top).toBeGreaterThan(boxes[0].top);
    const [back] = await editableMetrics(page, 'a[href="/reparaciones/1"]');
    expectTouchSized(back);
  } else {
    expect(Math.abs(boxes[0].top - boxes[1].top)).toBeLessThanOrEqual(1);
    expect(boxes[1].left).toBeGreaterThan(boxes[0].left + boxes[0].width - 1);
  }
});

test('registro: controles táctiles sin zoom ni overflow horizontal', async ({ page }) => {
  await page.goto('/register');
  // evaluateAll no reintenta: medir recién cuando el formulario ya está renderizado.
  await expect(page.getByRole('heading', { name: 'Creá tu taller' })).toBeVisible();
  await expect(page.locator('button[type="submit"]')).toBeVisible();

  await expectNoHorizontalOverflow(page);
  const controls = await editableMetrics(page, 'input, button[type="submit"]');
  expect(controls.length).toBeGreaterThan(0);
  for (const control of controls) {
    expectTouchSized(control);
  }
  for (const input of controls.filter((control) => control.tag === 'input')) {
    expect(input.fontSize, `${controlDescription(input)} debe usar texto de 16px para evitar zoom`).toBeGreaterThanOrEqual(16);
  }
});

test('modal de reparación: queda dentro del viewport y mantiene el CTA visible', async ({ page, context }) => {
  await seedAuth(context);
  await mockApi(page);
  await page.goto('/reparaciones?nuevo=1');

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const geometry = await dialog.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return { top: rect.top, bottom: rect.bottom, width: rect.width, viewportHeight: innerHeight, viewportWidth: innerWidth };
  });

  expect(geometry.top).toBeGreaterThanOrEqual(0);
  expect(geometry.bottom).toBeLessThanOrEqual(geometry.viewportHeight);
  expect(geometry.width).toBeLessThanOrEqual(geometry.viewportWidth);
  await expectNoHorizontalOverflow(page);

  const submit = page.getByRole('button', { name: /crear reparación/i });
  await expect(submit).toBeVisible();
  const submitBox = await submit.boundingBox();
  expect(submitBox).not.toBeNull();
  expect((submitBox?.y ?? 0) + (submitBox?.height ?? 0)).toBeLessThanOrEqual(geometry.viewportHeight);

  // También validar los campos de la sección colapsable, no los nodos ocultos
  // de un <details> cerrado (su bounding box es 0 por definición).
  await page.getByText('Detalles de ingreso (opcional)', { exact: true }).click();
  const fields = await editableMetrics(page, '[role="dialog"] input:not([type="checkbox"]):not([type="file"]), [role="dialog"] textarea, [role="dialog"] select');
  for (const field of fields) {
    expect(field.fontSize, `${controlDescription(field)} debe usar texto de 16px para evitar zoom`).toBeGreaterThanOrEqual(16);
    expectTouchSized(field);
  }

  await page.getByLabel(/^Nombre/).fill('Ana');
  await page.getByLabel(/^Teléfono/).fill('1155550000');
  await page.getByLabel(/^Marca/).click();
  await page.getByRole('option', { name: 'Apple', exact: true }).click();
  // El mismo panel sigue con los modelos de la marca.
  await page.getByRole('combobox', { name: 'Buscá o escribí otro modelo' }).fill('iphone 13');
  await page.getByRole('option', { name: 'iPhone 13', exact: true }).click();
  await page.getByLabel(/^Problema reportado/).fill('No enciende');
  const garantia = page.getByLabel('Garantía (días)');
  await garantia.fill('0');
  await page.getByText('Detalles de ingreso (opcional)', { exact: true }).click();
  await submit.click();
  await expect(page.getByText('Mín. 1', { exact: true })).toBeVisible();
  await expect(garantia).toBeFocused();
});

test('marca y modelo: un panel con las dos listas, el buscador siempre a la vista y filas para el dedo', async ({ page, context }) => {
  await seedAuth(context);
  await mockApi(page);
  await page.goto('/reparaciones?nuevo=1');
  await page.getByLabel('Tipo de equipo').selectOption('CELULAR');

  await page.getByLabel(/^Marca/).tap();
  const marca = page.getByRole('dialog', { name: 'Marca', exact: true });
  await expect(marca.getByRole('combobox')).not.toBeFocused();
  await marca.getByRole('option', { name: 'Samsung' }).tap();

  // Sin cerrar, el panel sigue con los modelos. El teclado espera a que toquen el buscador.
  const modelo = page.getByRole('dialog', { name: 'Modelo de Samsung', exact: true });
  const buscarModelo = modelo.getByRole('combobox');
  await expect(buscarModelo).toBeInViewport({ ratio: 1 });
  await expect(buscarModelo).not.toBeFocused();
  await buscarModelo.tap();
  await expect(buscarModelo).toBeFocused();
  await expect.poll(async () => (await buscarModelo.boundingBox())!.y).toBeLessThan(160);
  const antes = await buscarModelo.boundingBox();
  await buscarModelo.pressSequentially('a5');
  const opcion = modelo.getByRole('option', { name: 'Galaxy A54' });
  await expect(opcion).toBeVisible();
  // Al filtrar no salta: el buscador queda en su lugar, arriba de la lista.
  const despues = await buscarModelo.boundingBox();
  const lista = await modelo.getByRole('listbox').boundingBox();
  expect(despues?.y).toBe(antes?.y);
  expect(lista!.y).toBeGreaterThanOrEqual(despues!.y + despues!.height);
  expect((await opcion.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await opcion.tap();
  await expect(page.locator('[data-modal-sheet]')).toHaveCount(0);
  await expect(page.getByLabel(/^Marca/)).toHaveText('Samsung');
  await expect(page.getByLabel(/^Modelo/)).toHaveText('Galaxy A54');

  await page.getByLabel(/^Modelo/).tap();
  await buscarModelo.fill('Raro 9');
  await modelo.getByRole('button', { name: 'Usar «Raro 9»' }).tap();
  await expect(page.getByLabel(/^Modelo/)).toHaveText('Raro 9');

  // Una marca sin lista deja el cursor en el modelo.
  await page.getByLabel(/^Modelo/).tap();
  await modelo.getByRole('button', { name: 'Volver a Marca' }).tap();
  await expect(marca.getByRole('option', { name: 'Samsung' })).toHaveAttribute('aria-selected', 'true');
  await marca.getByRole('button', { name: 'Cerrar' }).tap();
  await page.getByLabel('Tipo de equipo').selectOption('MONITOR');
  await expect(page.getByLabel(/^Modelo/)).toHaveText('Raro 9');
  await page.getByLabel(/^Modelo/).tap();
  await modelo.getByRole('option', { name: 'S24F350' }).tap();
  await page.getByLabel(/^Marca/).tap();
  await marca.getByRole('combobox').fill('Marca del barrio');
  await marca.getByRole('button', { name: 'Usar «Marca del barrio»' }).tap();
  await expect(page.getByLabel(/^Modelo/)).toHaveValue('');
  await expect(page.getByLabel(/^Modelo/)).toBeFocused();
  await expect(page.getByRole('heading', { name: 'Nueva reparación' })).toBeVisible();
});

test('marca y modelo: el panel se cierra arrastrándolo hacia abajo o tocando afuera', async ({ page, context }) => {
  await seedAuth(context);
  await mockApi(page);
  await page.goto('/reparaciones?nuevo=1');
  await page.getByLabel('Tipo de equipo').selectOption('CONSOLA');
  const abrir = async () => {
    await page.getByLabel(/^Marca/).tap();
    const titulo = page.getByRole('dialog', { name: 'Marca', exact: true }).getByRole('heading', { name: 'Marca' });
    await expect(titulo).toBeInViewport({ ratio: 1 });
    // El panel termina de subir antes de arrastrarlo. Solo el panel: un indicador de carga del fondo no termina nunca.
    await expect.poll(() => titulo.evaluate((nodo) => nodo.closest('[data-modal-sheet]')!.getAnimations({ subtree: true })
      .map(({ effect, playState }) => `${(effect as KeyframeEffect).target?.className} ${playState}`))).toEqual([]);
    return titulo;
  };
  const arrastrar = async (distancia: number) => {
    const caja = (await (await abrir()).boundingBox())!;
    const x = caja.x + 10;
    const y = caja.y + caja.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + distancia / 2, { steps: 4 });
    await page.mouse.move(x, y + distancia, { steps: 4 });
    // Quieto antes de soltar: decide la distancia, no la velocidad.
    await page.waitForTimeout(80);
    await page.mouse.move(x, y + distancia + 1);
    await page.mouse.up();
  };
  const paneles = page.locator('[data-modal-sheet]');

  await arrastrar(30);
  await expect(page.getByRole('dialog', { name: 'Marca', exact: true })).toBeVisible();
  await page.getByRole('dialog', { name: 'Marca', exact: true }).getByRole('button', { name: 'Cerrar' }).tap();
  await expect(paneles).toHaveCount(0);

  await arrastrar(140);
  await expect(paneles).toHaveCount(0);

  await abrir();
  await page.touchscreen.tap(8, 4);
  await expect(paneles).toHaveCount(0);
  await expect(page.getByLabel(/^Marca/)).toHaveText('Elegí o escribí la marca');
  await expect(page.getByRole('heading', { name: 'Nueva reparación' })).toBeVisible();
});

test('versión nueva: al volver a la app avisa sin tapar nada y recarga solo con el botón', async ({ page, context }) => {
  await seedAuth(context);
  await mockApi(page);
  await page.goto('/reparaciones');
  await expect(page.getByRole('heading', { name: 'Reparaciones', level: 1 })).toBeVisible();
  const aviso = page.getByText('Hay una versión nueva de OrdenFix');
  await expect(aviso).toHaveCount(0);

  // El servidor de desarrollo no tiene archivos publicados: se simulan el que abrió la página y el nuevo.
  await page.route('**/login', (route) => (route.request().resourceType() === 'fetch'
    ? route.fulfill({ contentType: 'text/html', body: '<script type="module" crossorigin src="/assets/index-nueva.js"></script>' })
    : route.fallback()));
  await page.evaluate(() => {
    const script = document.createElement('script');
    script.type = 'module';
    script.setAttribute('src', '/assets/index-vieja.js');
    document.head.append(script);
    const ahora = Date.now;
    Date.now = () => ahora() + 10 * 60_000;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(aviso).toBeVisible();
  const actualizar = page.getByRole('button', { name: 'Actualizar', exact: true });
  await expect(actualizar).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await Promise.all([page.waitForEvent('load'), actualizar.tap()]);
  await expect(aviso).toHaveCount(0);
});

test('combobox remoto: pagina dentro del modal y restaura el foco al cerrar', async ({ page, context }) => {
  await seedAuth(context);
  const equipos = Array.from({ length: 21 }, (_, index) => ({
    id: index + 1,
    // La fuente ordena por id desc: el id 1 queda realmente en la página 2.
    marca: index === 0 ? 'Motorola' : 'Marca',
    modelo: index === 0 ? 'Edge 50' : `Modelo ${index + 1}`,
    imei: null,
    color: null,
    descripcion: null,
    clienteId: 1,
    clienteNombre: 'Ana',
    clienteApellido: 'Gómez',
  }));
  await mockApi(page, {
    equipos,
  });
  await page.goto('/reparaciones?nuevo=1');

  const dialog = page.getByRole('dialog');
  await page.getByRole('button', { name: /elegir equipo existente/i }).click();
  const trigger = page.getByLabel(/^equipo/i);
  const firstPage = page.waitForRequest((request) => {
    const url = new URL(request.url());
    return url.pathname.endsWith('/api/equipos')
      && url.searchParams.get('page') === '0'
      && url.searchParams.get('size') === '20';
  });
  await trigger.click();
  await firstPage;

  const search = page.getByRole('combobox', { name: 'Buscar equipo' });
  const listbox = page.getByRole('listbox');
  const loadMore = page.getByRole('button', { name: 'Cargar más', exact: true });
  await expect(search).toBeVisible();
  await expect(search).toBeFocused();
  await expect(loadMore).toBeVisible();
  await expect(loadMore).toBeInViewport();

  const popoverMetrics = await listbox.locator('..').evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return {
      left: rect.left,
      right: rect.right,
      top: rect.top,
      bottom: rect.bottom,
      viewportWidth: window.visualViewport?.width ?? innerWidth,
      viewportHeight: window.visualViewport?.height ?? innerHeight,
    };
  });
  expect(popoverMetrics.left).toBeGreaterThanOrEqual(7);
  expect(popoverMetrics.right).toBeLessThanOrEqual(popoverMetrics.viewportWidth - 7);
  expect(popoverMetrics.top).toBeGreaterThanOrEqual(0);
  expect(popoverMetrics.bottom).toBeLessThanOrEqual(popoverMetrics.viewportHeight + 1);

  const listMetrics = await listbox.evaluate((element) => ({
    clientHeight: element.clientHeight,
    scrollHeight: element.scrollHeight,
  }));
  expect(listMetrics.scrollHeight).toBeGreaterThan(listMetrics.clientHeight);

  await search.press('Tab');
  await expect(loadMore).toBeFocused();
  const secondPage = page.waitForRequest((request) => {
    const url = new URL(request.url());
    return url.pathname.endsWith('/api/equipos') && url.searchParams.get('page') === '1';
  });
  await loadMore.press('Enter');
  await secondPage;

  await page.getByRole('option', { name: /motorola edge 50/i }).click();
  await expect(trigger).toHaveText(/motorola edge 50/i);
  await expect(trigger).toBeFocused();

  await trigger.click();
  await expect(search).toBeFocused();

  await search.press('Escape');
  await expect(search).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(dialog).toBeVisible();

  await closeDialog(dialog, true);
});

test('listados: búsquedas usables y páginas sin overflow', async ({ page, context }) => {
  await seedAuth(context);
  await mockApi(page, {
    suscripcion: {
      plan: 'PRO',
      estado: 'ACTIVA',
      reparacionesEsteMes: 0,
      limiteReparacionesMes: null,
      funciones: { inventario: true, cobros: true, empleadosMultiples: true },
    },
  });

  for (const path of ['/clientes', '/equipos', '/reparaciones', '/repuestos', '/inventario']) {
    await page.goto(path);
    await expectNoHorizontalOverflow(page);
    const search = page.locator('input[placeholder^="Buscar"]');
    await expect(search).toBeVisible();
    const metrics = await search.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return { height: rect.height, fontSize: Number.parseFloat(getComputedStyle(element).fontSize) };
    });
    // Chromium puede devolver 43.99999px por redondeo subpixel para `min-h-11`.
    expect(Math.round(metrics.height)).toBeGreaterThanOrEqual(44);
    expect(metrics.fontSize).toBeGreaterThanOrEqual(16);
  }
});

test('acciones de inventario y repuestos quedan visibles y son táctiles', async ({ page, context }) => {
  await seedAuth(context);
  await mockApi(page, {
    suscripcion: {
      plan: 'PRO',
      estado: 'ACTIVA',
      reparacionesEsteMes: 0,
      limiteReparacionesMes: null,
      funciones: { inventario: true, cobros: true, empleadosMultiples: true },
    },
    articulos: [
      {
        id: 1,
        nombre: 'Pantalla de prueba',
        sku: 'P-001',
        precio: 50000,
        costo: 30000,
        stock: 4,
        stockMinimo: 1,
        stockBajo: false,
      },
    ],
    repuestos: [
      {
        id: 2,
        nombre: 'Pin de carga',
        descripcion: 'Original',
        precio: 15000,
        reparacionId: null,
      },
    ],
  });

  await page.goto('/inventario');
  await expectNoHorizontalOverflow(page);
  for (const name of ['Ajustar stock', 'Editar', 'Eliminar']) {
    const action = page.getByRole('button', { name, exact: true });
    await expect(action).toBeVisible();
    const box = await action.boundingBox();
    expect(Math.round(box?.height ?? 0)).toBeGreaterThanOrEqual(44);
    expect(Math.round(box?.width ?? 0)).toBeGreaterThanOrEqual(44);
  }

  await page.goto('/repuestos');
  await expectNoHorizontalOverflow(page);
  for (const name of ['Editar', 'Eliminar']) {
    const action = page.getByRole('button', { name, exact: true });
    await expect(action).toBeVisible();
    const box = await action.boundingBox();
    expect(Math.round(box?.height ?? 0)).toBeGreaterThanOrEqual(44);
    expect(Math.round(box?.width ?? 0)).toBeGreaterThanOrEqual(44);
  }
});

const GANANCIAS_NOVIEMBRE = {
  mes: '2026-11',
  enCurso: false,
  reparaciones: 12,
  total: 900_000,
  costoRepuestos: 310_000,
  ganancia: 590_000,
  sinCosto: [
    { id: 7, codigo: 'ORD-2026-0007', equipo: `Samsung Galaxy ${'A32'.repeat(12)}`, repuestosSinCosto: 2 },
    { id: 9, codigo: 'ORD-2026-0009', equipo: 'iPhone 11', repuestosSinCosto: 1 },
  ],
  anterior: { mes: '2026-10', reparaciones: 10, total: 800_000, ganancia: null, sinCosto: 3 },
  comparacion: {
    inflacion: 1.5,
    total: { anteriorAjustado: 812_000, variacionReal: 10.8 },
    ganancia: null,
  },
  sinComparacion: null,
};

test('ganancias: cambia de mes sin overflow, con objetivos táctiles y el motivo a la vista', async ({ page, context }) => {
  await seedAuth(context);
  // Fecha fija: el mes en curso (y qué botón está apagado) no depende del día en que corra el test.
  await page.clock.setFixedTime(new Date('2026-12-19T15:00:00Z'));
  await mockApi(page, {
    ...SMOKE_DATA,
    ganancias: (mes) => (mes === '2026-11'
      ? GANANCIAS_NOVIEMBRE
      : { ...GANANCIAS_NOVIEMBRE, mes, sinCosto: [], comparacion: null, sinComparacion: mes === '2026-12' ? 'MES_EN_CURSO' : 'INFLACION_PENDIENTE' }),
  });

  await page.goto('/numeros/ganancias?mes=2026-11');

  await expect(page.getByRole('heading', { name: 'Noviembre 2026' })).toBeVisible();
  const resumen = page.getByRole('region', { name: 'Resumen del mes' });
  await expect(resumen).toContainText('Falta el costo en 2 de 12 reparaciones: no están en esta ganancia.');
  const comparacion = page.getByRole('region', { name: 'Contra la inflación' });
  await expect(comparacion).toContainText('Le ganaste a la inflación: 10,8 % más que octubre');
  await expect(comparacion).toContainText('faltan costos en octubre (3 reparaciones)');
  await expectNoHorizontalOverflow(page);

  for (const control of await editableMetrics(page, 'main button, main a[href]')) expectTouchSized(control);

  // Pasar al mes en curso apaga "siguiente" y dice por qué (descripción accesible, sin texto largo al lado).
  await page.getByRole('button', { name: /Mes siguiente/ }).click();
  await expect(page.getByRole('heading', { name: 'Diciembre 2026' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Mes siguiente' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Mes siguiente' })).toHaveAccessibleDescription('Diciembre es el mes en curso: todavía no hay un mes siguiente.');
  await expect(page.getByText('Diciembre todavía no terminó.')).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.getByRole('button', { name: /Mes anterior/ }).click();
  await page.getByRole('button', { name: /Mes anterior/ }).click();
  await expect(page.getByRole('heading', { name: 'Octubre 2026' })).toBeVisible();
  await expect(page).toHaveURL(/\/numeros\/ganancias\?mes=2026-10$/);
  await expect(page.getByText('Todavía no se publicó la inflación de octubre.')).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('ganancias: el calendario de rango se abre como hoja de un mes, sin overflow, y la explicación entra en pantalla', async ({ page, context }) => {
  await seedAuth(context);
  await page.clock.setFixedTime(new Date('2026-12-19T15:00:00Z'));
  await mockApi(page, {
    ...SMOKE_DATA,
    ganancias: (mes, rango) => (rango
      ? { ...GANANCIAS_NOVIEMBRE, mes: null, ...rango, anterior: null, comparacion: null, sinComparacion: 'RANGO' }
      : { ...GANANCIAS_NOVIEMBRE, mes, desde: `${mes}-01`, hasta: `${mes}-28` }),
  });

  await page.goto('/numeros/ganancias?mes=2026-11');
  await expect(page.getByRole('heading', { name: 'Noviembre 2026' })).toBeVisible();

  const info = page.getByRole('button', { name: '¿Qué incluye Ganancias?', exact: true });
  await info.click();
  const note = page.getByRole('note', { name: 'Qué cuenta Ganancias' });
  await expect(note).toBeVisible();
  const noteBox = await note.boundingBox();
  const viewport = page.viewportSize();
  expect(noteBox && viewport && noteBox.x >= 0 && noteBox.x + noteBox.width <= viewport.width).toBe(true);
  await expectNoHorizontalOverflow(page);
  await page.keyboard.press('Escape');
  await expect(note).toBeHidden();

  const trigger = page.getByRole('button', { name: 'Período: Elegí las fechas', exact: true });
  expect(Math.round((await trigger.boundingBox())?.height ?? 0)).toBeGreaterThanOrEqual(44);
  await trigger.click();
  const panel = page.getByRole('dialog', { name: 'Período', exact: true });
  await expect(panel).toBeVisible();
  await expect(panel.getByRole('grid')).toHaveCount(1);
  // Una hoja de un mes abre en diciembre (hoy): se retrocede a noviembre para elegir los días.
  await panel.getByRole('button', { name: 'Mes anterior', exact: true }).click();
  await expect(panel.getByRole('grid', { name: 'noviembre 2026' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  const panelBox = await panel.boundingBox();
  expect(panelBox && viewport && panelBox.x >= 0 && panelBox.x + panelBox.width <= viewport.width).toBe(true);

  await panel.getByRole('button', { name: /^martes, 3 de noviembre de 2026/ }).click();
  await expect(panel.getByText('Elegí el día final')).toBeVisible();
  await panel.getByRole('button', { name: /^viernes, 20 de noviembre de 2026/ }).click();
  await panel.getByRole('button', { name: 'Aplicar', exact: true }).click();
  await expect(panel).toBeHidden();
  await expect(page.getByRole('heading', { name: '3 nov – 20 nov 2026' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Volver al mes', exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Contra la inflación' })).toContainText('eligiendo un mes entero');
  await expectNoHorizontalOverflow(page);
});

test('números: un empleado que abre Ganancias vuelve a Cobros, ve el aviso y la pantalla no pide datos', async ({ page, context }) => {
  await seedAuth(context, futureToken('ROLE_USER'));
  const pedidos: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.endsWith('/api/ganancias')) pedidos.push(request.url());
  });
  await mockApi(page, { ...SMOKE_DATA });

  await page.goto('/numeros/ganancias');

  await expect(page).toHaveURL(/\/numeros\/cobros$/);
  await expect(page.getByText('La caja la ve solo un administrador.')).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Ganancias' })).toHaveCount(0);
  await expectNoHorizontalOverflow(page);
  expect(pedidos).toEqual([]);
});

test('números: las pestañas y el período caben en la pantalla, se tocan bien y el período sigue al cambiar de pestaña', async ({ page, context }) => {
  await seedAuth(context);
  await page.clock.setFixedTime(new Date('2026-12-19T15:00:00Z'));
  await mockApi(page, {
    ...SMOKE_DATA,
    ganancias: (mes) => ({ ...GANANCIAS_NOVIEMBRE, mes, desde: `${mes}-01`, hasta: `${mes}-28` }),
  });

  await page.goto('/numeros/cobros');
  await expect(page.getByRole('tab', { name: 'Cobros' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('heading', { name: 'Diciembre 2026' })).toBeVisible();
  await expectNoHorizontalOverflow(page);

  // The cards are the tabs: side by side, close to the period control and in view without scrolling.
  const cobrosBox = await page.getByRole('tab', { name: 'Cobros' }).boundingBox();
  const gananciasBox = await page.getByRole('tab', { name: 'Ganancias' }).boundingBox();
  expect(cobrosBox && gananciasBox).toBeTruthy();
  expect(Math.abs(cobrosBox!.y - gananciasBox!.y)).toBeLessThan(2);
  expect(gananciasBox!.x).toBeGreaterThan(cobrosBox!.x + cobrosBox!.width - 1);
  expect(gananciasBox!.y + gananciasBox!.height).toBeLessThan(page.viewportSize()!.height);
  // "Hoy" shares the row of the date picker.
  const periodoBox = await page.getByRole('button', { name: /^Período/ }).boundingBox();
  const hoyBox = await page.getByRole('button', { name: 'Ver solo hoy' }).boundingBox();
  expect(Math.abs(periodoBox!.y - hoyBox!.y)).toBeLessThan(6);
  for (const control of await editableMetrics(page, 'main button, main a[href]')) expectTouchSized(control);

  await page.getByRole('button', { name: /Mes anterior/ }).click();
  await expect(page.getByRole('heading', { name: 'Noviembre 2026' })).toBeVisible();
  await page.getByRole('tab', { name: 'Ganancias' }).click();
  await expect(page).toHaveURL(/\/numeros\/ganancias\?mes=2026-11$/);
  await expect(page.getByRole('heading', { name: 'Noviembre 2026' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Resumen del mes' })).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.getByRole('tab', { name: 'Cobros' }).click();
  await expect(page).toHaveURL(/\/numeros\/cobros\?mes=2026-11$/);
  await expect(page.getByRole('heading', { name: 'Noviembre 2026' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('números: un empleado con la caja del día ve solo Cobros, sin pestañas ni período', async ({ page, context }) => {
  await seedAuth(context, futureToken('ROLE_USER'));
  await mockApi(page, {
    ...SMOKE_DATA,
    perfil: {
      usuario: { id: 2, username: 'Empleado', email: 'empleado@synthetic.invalid', role: 'USER', emailVerificado: true },
      taller: { id: 1, nombre: 'Taller', telefono: null, empleadosVenCajaDelDia: true },
    },
  });

  await page.goto('/numeros/cobros');

  await expect(page.getByText('Ves solo la caja de hoy.')).toBeVisible();
  await expect(page.getByRole('tablist')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Período/ })).toHaveCount(0);
  await expect(page.getByText('Ganancias')).toHaveCount(0);
  await expectNoHorizontalOverflow(page);
});

test('dólar y precios: el diálogo no desborda, se toca bien y el ejemplo sigue al recargo', async ({ page, context }) => {
  await seedAuth(context);
  await mockApi(page, SMOKE_DATA);

  await page.goto('/inventario');
  await page.getByRole('button', { name: 'Dólar y precios', exact: true }).click();
  await expect(page.getByRole('radio', { name: /dólar oficial/i })).toBeChecked();

  const dialog = await expectMobileDialog(page, { title: 'Dólar y precios', cta: 'Guardar' });
  await expect(dialog.getByText('Un repuesto que te cuesta $ 10.000 se sugiere a $ 14.000')).toBeVisible();
  await expect(dialog.getByText('US$ 1 = $ 1.649,18. Dólar del 18/12.')).toBeVisible();

  // Las opciones del dólar son filas enteras tocables, no solo el círculo.
  for (const opcion of await dialog.locator('label:has(input[type="radio"])').all()) {
    const box = await opcion.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  }

  await dialog.getByRole('radio', { name: /mi propio dólar/i }).check();
  await expect(dialog.getByLabel('Valor de mi dólar')).toBeVisible();
  await expectEditableControls(dialog);
  await expectNoHorizontalOverflow(page);

  const recargo = dialog.getByLabel(/cuánto le sumás al costo/i);
  await recargo.fill('12,5');
  await expect(dialog.getByText('Un repuesto que te cuesta $ 10.000 se sugiere a $ 11.300')).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await closeDialog(dialog);
});

test('artículo en US$: muestra la conversión y el precio sugerido sin desbordar, con objetivos táctiles', async ({ page, context }) => {
  await seedAuth(context);
  await mockApi(page, SMOKE_DATA);

  await page.goto('/inventario');
  await page.getByRole('button', { name: 'Nuevo artículo', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Nuevo artículo', exact: true });
  await expect(dialog.getByRole('group', { name: 'Moneda del costo' })).toBeVisible();

  const dolares = dialog.getByRole('button', { name: /dólares/i });
  await expect(dolares).toBeEnabled();
  await dolares.click();
  await expect(dolares).toHaveAttribute('aria-pressed', 'true');

  await dialog.getByLabel('Costo', { exact: true }).fill('20');
  await expect(dialog.getByText('US$ 20 × $ 1.649,18 = $ 32.983,60. Dólar del 18/12.')).toBeVisible();
  await expect(dialog.getByText('Precio sugerido: $ 46.200 (costo + 40 %)')).toBeVisible();

  // Ni el interruptor ni "Usar" quedan chicos: lo miden expectDialogButtons y expectEditableControls.
  await expectMobileDialog(page, { title: 'Nuevo artículo', cta: 'Crear artículo' });

  await dialog.getByRole('button', { name: 'Usar', exact: true }).click();
  await expect(dialog.getByLabel(/precio venta/i)).toHaveValue('46.200');
  await expectNoHorizontalOverflow(page);

  await closeDialog(dialog, true);
});

test('dólar y precios: un empleado no ve la configuración ni el costo en dólares y no pide nada de precios', async ({ page, context }) => {
  await seedAuth(context, futureToken('ROLE_USER'));
  const pedidos: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (path.endsWith('/api/precios/config') || path.endsWith('/api/inventario/precios-atrasados')) pedidos.push(path);
  });
  await mockApi(page, SMOKE_DATA);

  await page.goto('/inventario?vista=precios-atrasados');

  await expect(page.getByRole('button', { name: 'Activos', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Dólar y precios', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Precios atrasados', exact: true })).toHaveCount(0);

  await page.getByRole('button', { name: 'Nuevo artículo', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Nuevo artículo', exact: true });
  await expect(dialog.getByLabel(/precio venta/i)).toBeVisible();
  await expect(dialog.getByRole('group', { name: 'Moneda del costo' })).toHaveCount(0);
  await expect(dialog.getByText(/precio sugerido/i)).toHaveCount(0);
  await expectNoHorizontalOverflow(page);
  expect(pedidos).toEqual([]);
});

const AVISO_PENDIENTE = {
  reparacionId: 1,
  numeroOrden: 'ORD-2026-0001',
  cliente: 'Ana Gómez',
  telefono: '1155550000',
  equipo: 'Apple iPhone 13',
  estado: 'COMPLETADO',
  motivo: 'SIN_AVISAR',
  desde: '2026-12-16T09:00:00',
  ultimoAviso: null,
};

const AVISOS_PENDIENTES = [
  AVISO_PENDIENTE,
  {
    ...AVISO_PENDIENTE,
    reparacionId: 2,
    numeroOrden: 'ORD-2026-0002',
    cliente: 'Cliente con un nombre muy largo que no entra en una sola línea de un celular chico',
    telefono: null,
    equipo: 'Samsung Galaxy S21 Ultra 5G con funda y protector de pantalla',
    estado: 'LISTO_SIN_REPARAR',
    motivo: 'RECORDAR_RETIRO',
    desde: '2026-12-01T09:00:00',
    ultimoAviso: '2026-12-10T10:00:00',
  },
];

test('clientes por avisar: la lista no desborda, explica lo que falta y todo se toca bien', async ({ page, context }) => {
  await seedAuth(context);
  await mockApi(page, { ...SMOKE_DATA, avisos: AVISOS_PENDIENTES });

  await page.goto('/reparaciones/por-avisar');

  await expect(page.getByRole('heading', { name: 'Clientes por avisar', level: 1 })).toBeVisible();
  await expect(page.getByText(/^Sin avisar desde/)).toBeVisible();
  await expect(page.getByText(/Le avisaste hace \d+ días y no lo retiró/)).toBeVisible();
  // Sin teléfono: WhatsApp apagado con el motivo a la vista, y "Ya le avisé" sigue disponible.
  await expect(page.getByText('No tiene teléfono cargado.')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Avisar por WhatsApp a Cliente con un nombre/ })).toBeDisabled();
  await expect(page.getByRole('button', { name: /^Ya le avisé a Cliente con un nombre/ })).toBeEnabled();
  await expectNoHorizontalOverflow(page);

  for (const control of await editableMetrics(page, 'main button, main a[href]')) expectTouchSized(control);
});

test('clientes por avisar: registra por WhatsApp y a mano, y deshacer devuelve la fila', async ({ page, context }) => {
  await seedAuth(context);
  // WhatsApp se abre en una pestaña nueva: acá se registra a dónde iría, sin salir de la app.
  await page.addInitScript(() => {
    const abiertas: string[] = [];
    (window as unknown as { __wa: string[] }).__wa = abiertas;
    window.open = () => ({
      location: { set href(url: string) { abiertas.push(url); } },
      close: () => undefined,
    }) as unknown as Window;
  });
  await mockApi(page, { ...SMOKE_DATA, avisos: AVISOS_PENDIENTES });

  await page.goto('/reparaciones/por-avisar');

  await page.getByRole('button', { name: 'Avisar por WhatsApp a Ana Gómez' }).click();
  const aviso = page.getByRole('status').filter({ hasText: 'Marcamos que le avisaste a Ana Gómez.' });
  await expect(aviso).toBeVisible();
  await expect(aviso).toContainText('Si no mandaste el mensaje, deshacelo.');
  await expect(aviso).toBeFocused();
  expect(await page.evaluate(() => (window as unknown as { __wa: string[] }).__wa)).toEqual(['https://wa.me/5491155550000?text=Hola']);
  await expect(page.getByRole('button', { name: 'Avisar por WhatsApp a Ana Gómez' })).toHaveCount(0);
  await expectNoHorizontalOverflow(page);
  for (const control of await editableMetrics(page, 'main button, main a[href]')) expectTouchSized(control);

  // El aviso se queda hasta deshacer o cerrar: no se va solo.
  await page.waitForTimeout(1500);
  await expect(aviso).toBeVisible();

  await aviso.getByRole('button', { name: 'Deshacer' }).click();
  await expect(page.getByRole('button', { name: 'Avisar por WhatsApp a Ana Gómez' })).toBeVisible();
  await expect(aviso).toHaveCount(0);

  await page.getByRole('button', { name: 'Ya le avisé a Ana Gómez' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Marcamos que le avisaste a Ana Gómez.' })).not.toContainText('Si no mandaste el mensaje');
  await expect(page.getByRole('button', { name: 'Ya le avisé a Ana Gómez' })).toHaveCount(0);
});

test('por avisar: la entrada de Reparaciones y la fila de Inicio entran en 320 px y llevan a la lista', async ({ page, context }) => {
  await seedAuth(context);
  await page.setViewportSize({ width: 320, height: 640 });
  await mockApi(page, { ...SMOKE_DATA, avisos: AVISOS_PENDIENTES });

  await page.goto('/dashboard');
  const fila = page.getByRole('link', { name: /2 clientes por avisar/ });
  await expect(fila).toBeVisible();
  expect(Math.round((await fila.boundingBox())?.height ?? 0)).toBeGreaterThanOrEqual(44);
  await expectNoHorizontalOverflow(page);

  await page.goto('/reparaciones?vista=list');
  const entrada = page.getByRole('link', { name: /^Por avisar/ });
  await expect(entrada).toContainText('2');
  expect(Math.round((await entrada.boundingBox())?.height ?? 0)).toBeGreaterThanOrEqual(44);
  await expectNoHorizontalOverflow(page);

  await entrada.click();
  await expect(page).toHaveURL(/\/reparaciones\/por-avisar$/);
  await expect(page.getByRole('heading', { name: 'Clientes por avisar', level: 1 })).toBeVisible();
});

test('por avisar: sin nadie pendiente no hay fila en Inicio y la lista lo dice', async ({ page, context }) => {
  await seedAuth(context);
  await mockApi(page, { ...SMOKE_DATA, avisos: [] });

  await page.goto('/dashboard');
  await expect(page.getByRole('region', { name: 'Indicadores del taller' })).toBeVisible();
  await expect(page.getByRole('link', { name: /por avisar/ })).toHaveCount(0);

  await page.goto('/reparaciones/por-avisar');
  await expect(page.getByText('No hay clientes por avisar')).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('presupuesto nuevo a 320 px: alcanza con el total, ninguna lista se abre sola y el desglose entra', async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await seedAuth(context);
  await mockApi(page, { reparacionDetalle: { estado: 'EN_DIAGNOSTICO', fechaEntrega: null } });
  let body: unknown;
  await page.route((url) => url.pathname === '/api/reparaciones/1/presupuestos', async (route) => {
    if (route.request().method() !== 'POST') return route.fulfill({ json: [] });
    body = route.request().postDataJSON();
    return route.fulfill({ status: 201, json: { id: 20 } });
  });
  await page.goto('/reparaciones/1');
  await page.getByRole('button', { name: 'Nuevo', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Nuevo presupuesto' });
  await expect(dialog.getByLabel('Precio total', { exact: true })).toBeVisible();
  await expect(page.locator('select:focus')).toHaveCount(0);
  await expectNoHorizontalOverflow(page);

  await dialog.getByRole('button', { name: 'Con desglose' }).click();
  await dialog.getByLabel('Tipo de ítem').selectOption('REPUESTO');
  await expect(dialog.getByLabel('Detalle', { exact: true })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await expectDialogButtons(dialog);

  await dialog.getByRole('button', { name: 'Precio total' }).click();
  await dialog.getByLabel('Precio total', { exact: true }).fill('50000');
  await dialog.getByRole('button', { name: 'Crear presupuesto' }).click();
  await expect(dialog).toHaveCount(0);
  expect(body).toMatchObject({ items: [{ tipoItem: 'SIN_DESGLOSE', cantidad: 1, precioUnitario: 50000 }] });
});

test('fotos del equipo a 320 px: se ve la sección, se agrega una foto y se abre en grande', async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await seedAuth(context);
  await mockApi(page, {
    perfil: { ...defaultPerfil, fotosHabilitadas: true },
    reparacionDetalle: { estado: 'EN_PROCESO', fechaEntrega: null },
  });
  // La imagen la genera el propio navegador: así seguro la puede volver a decodificar.
  let png = Buffer.alloc(0);
  const id = '00000000-0000-4000-8000-000000000001';
  const intent = { id, expiresAt: '2099-01-01T00:00:00Z' };
  const contentPath = `/api/reparaciones/1/cargas-foto/${id}/contenido`;
  const saved: Record<string, unknown>[] = [];
  let payload: { sha256: string; bytes: number; momento: string } | undefined;
  await page.route(
    (url) => url.origin === 'http://localhost:8080' && /\/api\/reparaciones\/1\/(fotos|requisitos-fotos|cargas-foto)/.test(url.pathname),
    async (route) => {
      const request = route.request();
      const { pathname } = new URL(request.url());
      if (pathname.endsWith('/requisitos-fotos')) {
        return route.fulfill({ json: {
          atestacionTexto: 'Confirmo que el cliente autorizó registrar fotos de su equipo.',
          limites: { maxBytes: 8_000_000, mimeTypes: ['image/jpeg', 'image/png'], maxFotos: 100 },
        } });
      }
      if (pathname.endsWith('/fotos')) return route.fulfill({ json: saved });
      if (pathname.endsWith(`/fotos/${id}/contenido`)) return route.fulfill({ body: png, contentType: 'image/png' });
      if (pathname.endsWith('/cargas-foto')) {
        payload = request.postDataJSON();
        return route.fulfill({ json: { ...intent, estado: 'AUTORIZADA', upload: { method: 'PUT', url: contentPath } } });
      }
      if (pathname === contentPath) return route.fulfill({ json: { ...intent, estado: 'SUBIDA', upload: null } });
      const photo = {
        id, momento: payload!.momento, mimeType: 'image/jpeg', bytes: payload!.bytes, sha256: payload!.sha256,
        createdAt: '2026-09-09T12:00:00Z',
      };
      saved.push(photo);
      return route.fulfill({ json: photo });
    },
  );

  await page.goto('/reparaciones/1');

  const section = page.getByRole('region', { name: 'Fotos del equipo' });
  await expect(section.getByText('Solo las ve tu taller.')).toBeVisible();
  const arrival = section.getByRole('region', { name: 'Cómo llegó' });
  await expect(arrival.getByText('Todavía no hay fotos de cómo llegó.')).toBeVisible();
  await expectNoHorizontalOverflow(page);

  png = Buffer.from(await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 2400;
    canvas.height = 1200;
    canvas.getContext('2d')!.fillRect(0, 0, 1200, 1200);
    return canvas.toDataURL('image/png').split(',')[1];
  }), 'base64');
  await arrival.locator('input[multiple]').setInputFiles({ name: 'equipo.png', mimeType: 'image/png', buffer: png });
  const dialog = page.getByRole('dialog', { name: 'Agregar fotos de cómo llegó' });
  await expect(dialog.getByAltText('Foto local 1')).toBeVisible();
  await dialog.getByRole('checkbox').check();
  await expectNoHorizontalOverflow(page);
  await dialog.getByRole('button', { name: 'Confirmar y guardar fotos' }).click();
  // Se guarda detrás: el diálogo ya se cerró.
  await expect(dialog).toHaveCount(0);
  await expect.poll(() => payload?.momento).toBe('INGRESO');

  await arrival.getByRole('button', { name: /Ver foto 1 de cómo llegó/ }).click();
  const viewer = page.getByRole('dialog', { name: 'Cómo llegó · foto 1 de 1' });
  await expect(viewer.getByAltText('Foto de cómo llegó')).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await expectDialogButtons(viewer);
});
