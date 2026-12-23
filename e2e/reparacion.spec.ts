import { test, expect } from '@playwright/test';
import { defaultPerfil, futureToken, mockApi, seedAuth } from './helpers';

for (const cobrosHabilitados of [false, true]) {
  test(`entrega con precio final cargado, con módulo de cobros ${cobrosHabilitados ? 'habilitado' : 'deshabilitado'}`, async ({ page, context }) => {
    await seedAuth(context);
    await mockApi(page, {
      suscripcion: {
        plan: cobrosHabilitados ? 'PRO' : 'FREE',
        estado: 'ACTIVA',
        funciones: { inventario: false, cobros: cobrosHabilitados, empleadosMultiples: false },
      },
      reparacionDetalle: {
        estado: 'COMPLETADO',
        fechaEntrega: null,
        cobrado: 0,
        saldo: 50000,
        estadoPago: 'SIN_COBRAR',
      },
      cobros: { total: 50000, cobrado: 0, saldo: 50000, pagado: false, cobros: [] },
    });
    const escrituras: string[] = [];
    const consultasCobros: string[] = [];
    page.on('request', (request) => {
      const pathname = new URL(request.url()).pathname;
      if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method())) escrituras.push(pathname);
      if (request.method() === 'GET' && pathname.endsWith('/cobros')) consultasCobros.push(pathname);
    });

    await page.goto('/reparaciones/1');
    if (cobrosHabilitados) {
      await expect(page.getByRole('button', { name: 'Registrar cobro', exact: true })).toBeEnabled();
    } else {
      await expect(page.getByRole('region', { name: 'Cobros', exact: true })).toHaveCount(0);
    }

    await page.getByRole('button', { name: /Entregar equipo/i }).click();
    const dialog = page.getByRole('dialog', { name: 'Cambiar estado', exact: true });
    await expect(dialog.getByRole('radio', { name: 'Entregado', exact: true })).toBeChecked();
    // Ya tiene precio final: no se vuelve a pedir.
    await expect(dialog.getByLabel(/Precio final/)).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Entregar', exact: true }).click();
    if (cobrosHabilitados) {
      await expect(dialog.getByRole('alert')).toContainText('Se entrega con $ 50.000 pendiente de cobro. ¿Confirmás la entrega?');
      await dialog.getByRole('button', { name: 'Confirmar entrega', exact: true }).click();
    }

    await expect(page.getByText('Reparación cerrada: no cambia más de estado.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Editar', exact: true })).toHaveAttribute('aria-disabled', 'true');
    await expect(page.getByText('Pendiente de cobro $ 50.000', { exact: true })).toBeVisible();
    expect(escrituras).toEqual(['/api/reparaciones/1/estado']);
    if (!cobrosHabilitados) expect(consultasCobros).toEqual([]);
  });
}

test('entregar una orden sin ningún precio lo pide vacío en el mismo diálogo y acepta $0', async ({ page, context }) => {
  await seedAuth(context);
  await mockApi(page, {
    reparacionDetalle: { estado: 'COMPLETADO', precioEstimado: null, precioFinal: null, total: 0, cobrado: 0, saldo: 0, fechaEntrega: null },
  });
  const escrituras: Array<{ metodo: string; ruta: string; cuerpo: Record<string, unknown> | null }> = [];
  page.on('request', (request) => {
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method())) {
      escrituras.push({ metodo: request.method(), ruta: new URL(request.url()).pathname, cuerpo: request.postDataJSON() as Record<string, unknown> | null });
    }
  });

  await page.goto('/reparaciones/1');
  await page.getByRole('button', { name: /Entregar equipo/i }).click();
  const dialog = page.getByRole('dialog', { name: 'Cambiar estado', exact: true });
  await expect(dialog.getByText('Usá $0 para garantías o trabajos sin cargo.')).toBeVisible();

  await dialog.getByRole('button', { name: 'Entregar', exact: true }).click();
  await expect(dialog.getByText(/Cargá el precio final para entregar/)).toBeVisible();
  expect(escrituras).toEqual([]);

  await dialog.getByLabel(/Precio final/).fill('0');
  await dialog.getByRole('button', { name: 'Entregar', exact: true }).click();

  await expect(page.getByText('Reparación cerrada: no cambia más de estado.')).toBeVisible();
  expect(escrituras).toHaveLength(1);
  expect(escrituras[0]).toEqual({ metodo: 'PATCH', ruta: '/api/reparaciones/1/estado', cuerpo: { estado: 'ENTREGADO', precioFinal: 0 } });
});

test('una orden entregada no se edita ni se elimina y explica por qué', async ({ page, context }) => {
  await seedAuth(context);
  await mockApi(page);

  await page.goto('/reparaciones/1');

  const editar = page.getByRole('button', { name: 'Editar', exact: true });
  const eliminar = page.getByRole('button', { name: 'Eliminar', exact: true });
  await expect(editar).toHaveAttribute('aria-disabled', 'true');
  await expect(editar).toHaveAccessibleName('Editar');
  await expect(eliminar).toHaveAccessibleName('Eliminar');
  await expect(eliminar).toHaveAttribute('aria-disabled', 'true');
  await expect(page.getByText('Las reparaciones entregadas, canceladas o abandonadas no se editan, para que el historial y lo cobrado queden como estaban.').first()).toBeVisible();
  await expect(page.getByText('Solo se eliminan reparaciones recién ingresadas, sin cobros, presupuestos ni repuestos.', { exact: true })).toBeVisible();
  // El botón sigue en el DOM pero no hace nada: el diálogo no aparece ni después de un rato.
  await editar.click({ force: true });
  await page.waitForTimeout(500);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Cambiar estado', exact: true })).toHaveCount(0);
});

test('alta rápida: crea una reparación en un paso desde ?nuevo=1', async ({ page, context }) => {
  await seedAuth(context);
  await mockApi(page);

  await page.goto('/reparaciones?nuevo=1');

  // El modal se abre solo por el parámetro
  await expect(page.getByRole('heading', { name: 'Nueva reparación' })).toBeVisible();

  await page.getByLabel(/^nombre/i).fill('Juan');
  await page.getByLabel(/teléfono/i).fill('1155551234');
  await page.getByLabel(/^marca/i).fill('Apple');
  await page.getByLabel(/^modelo/i).fill('iPhone 12');
  await page.getByLabel(/problema/i).fill('Pantalla rota');

  const reqPromise = page.waitForRequest(
    (r) => r.url().includes('/reparaciones/ingreso-rapido') && r.method() === 'POST'
  );
  await page.getByRole('button', { name: /crear reparación/i }).click();

  const req = await reqPromise;
  expect(req.postDataJSON()).toMatchObject({
    clienteNombre: 'Juan',
    clienteTelefono: '1155551234',
    equipoMarca: 'Apple',
    equipoModelo: 'iPhone 12',
    descripcionProblema: 'Pantalla rota',
  });

  // El modal se cierra tras crear
  await expect(page.getByRole('button', { name: /crear reparación/i })).toBeHidden();
});

test('alta rápida: la marca y el modelo se eligen de las sugerencias, sin que la lista quede cortada', async ({ page, context }) => {
  await seedAuth(context);
  await mockApi(page);
  await page.goto('/reparaciones?nuevo=1');
  await expect(page.getByRole('heading', { name: 'Nueva reparación' })).toBeVisible();

  await page.getByLabel('Tipo de equipo').selectOption('CELULAR');
  const marca = page.getByLabel(/^marca/i);
  await marca.click();
  const marcas = page.getByRole('listbox', { name: 'Sugerencias de marca' });
  await expect(marcas).toBeInViewport({ ratio: 1 });
  await marca.pressSequentially('moto');
  await marcas.getByRole('option', { name: 'Motorola' }).click();
  await expect(marca).toHaveValue('Motorola');

  const modelo = page.getByLabel(/^modelo/i);
  await modelo.click();
  const modelos = page.getByRole('listbox', { name: 'Sugerencias de modelo' });
  await expect(modelos).toBeInViewport({ ratio: 1 });
  await modelo.pressSequentially('g54');
  await modelos.getByRole('option', { name: 'Moto G54' }).click();
  await expect(modelo).toHaveValue('Moto G54');
  await expect(modelos).toBeHidden();
});

test('alta con cliente/equipo nuevos + detalles de ingreso: todo en un solo request', async ({ page, context }) => {
  await seedAuth(context);
  await mockApi(page);
  const escrituras: string[] = [];
  page.on('request', (r) => {
    if (r.method() !== 'GET') escrituras.push(`${r.method()} ${new URL(r.url()).pathname}`);
  });

  await page.goto('/reparaciones?nuevo=1');
  await expect(page.getByRole('heading', { name: 'Nueva reparación' })).toBeVisible();

  await page.getByLabel(/^nombre/i).fill('Ana');
  await page.getByLabel(/teléfono/i).fill('1166667777');
  await page.getByLabel(/^marca/i).fill('Samsung');
  await page.getByLabel(/^modelo/i).fill('A52');
  await page.getByLabel(/problema/i).fill('No enciende');
  await page.getByLabel('Estado').selectOption('EN_PROCESO');

  await page.getByText('Detalles de ingreso (opcional)').click();
  await page.locator('#patronDesbloqueo').fill('L invertida');
  await page.getByLabel(/mojado/i).check();

  const ingreso = page.waitForRequest(
    (r) => r.url().includes('/reparaciones/ingreso-rapido') && r.method() === 'POST'
  );
  await page.getByRole('button', { name: /crear reparación/i }).click();

  expect((await ingreso).postDataJSON()).toMatchObject({
    estado: 'EN_PROCESO',
    patronDesbloqueo: 'L invertida',
    mojado: true,
  });
  await expect(page).toHaveURL(/\/reparaciones\/999$/);
  expect(escrituras).toEqual(['POST /api/reparaciones/ingreso-rapido']);
});

test('aviso por email: se ofrece al cargar el email y se cierra con la entrega', async ({ page, context }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seedAuth(context);
  await mockApi(page, {
    reparacionDetalle: { estado: 'COMPLETADO', precioFinal: 50000, total: 50000, cobrado: 50000, saldo: 0, estadoPago: 'PAGADO', fechaEntrega: null },
  });
  let aviso = { estado: 'SIN_EMAIL', reintentable: false };
  let pedidos = 0;
  await page.route('**/api/reparaciones/1/notificacion-email', (route) => route.fulfill({ json: aviso }));
  await page.route('**/api/reparaciones/1/notificacion-email/reintentos', (route) => {
    pedidos += 1;
    aviso = { estado: 'PENDIENTE', reintentable: false };
    return route.fulfill({ json: aviso });
  });
  const tarjeta = page.getByRole('region', { name: 'Notificación por email', exact: true });
  const enviar = tarjeta.getByRole('button', { name: 'Enviar aviso por email', exact: true });

  await page.goto('/reparaciones/1');
  await expect(tarjeta).toContainText('Este cliente no tiene un email válido cargado.');
  await expect(enviar).toHaveCount(0);

  // The customer gets an email elsewhere: coming back to the repair is enough to offer the send.
  aviso = { estado: 'SIN_EMAIL', reintentable: true };
  await page.reload();
  await expect(enviar).toBeEnabled();
  await tarjeta.screenshot({ path: testInfo.outputPath('aviso-listo.png') });
  await enviar.click();
  await expect(tarjeta.getByRole('status')).toContainText('Pendiente');
  expect(pedidos).toBe(1);

  await page.getByRole('button', { name: /Entregar equipo/i }).click();
  await page.getByRole('dialog', { name: 'Cambiar estado', exact: true }).getByRole('button', { name: 'Entregar', exact: true }).click();
  await expect(tarjeta).toContainText('El equipo ya se entregó, este aviso ya no hace falta.');
  await expect(tarjeta.getByRole('button')).toHaveCount(0);
  await tarjeta.screenshot({ path: testInfo.outputPath('aviso-entregado.png') });
});

const GANANCIA_SIN_COSTO = {
  total: 50_000,
  costoRepuestos: 0,
  ganancia: null,
  repuestosSinCosto: [{ id: 11, nombre: 'Módulo OLED', cantidad: 1, costoSugerido: 7000 }],
};

test('ganancia: un administrador carga el costo que falta en una reparación entregada y ve la ganancia', async ({ page, context }, testInfo) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await seedAuth(context);
  await mockApi(page, {
    repuestosReparacion: [{ id: 11, nombre: 'Módulo OLED', descripcion: null, precio: 20_000, cantidad: 1, reparacionId: 1 }],
    reparacionDetalle: { totalRepuestos: 20_000, ganancia: GANANCIA_SIN_COSTO },
  });
  const costos: unknown[] = [];
  page.on('request', (request) => {
    if (request.method() === 'PATCH' && new URL(request.url()).pathname === '/api/repuestos/11/costo') costos.push(request.postDataJSON());
  });

  await page.goto('/reparaciones/1');
  const tarjeta = page.getByRole('region', { name: 'Ganancia', exact: true });
  await expect(tarjeta).toContainText('Falta el costo de 1 repuesto para calcular la ganancia.');
  await expect(tarjeta.getByTestId('ganancia-resultado')).toHaveCount(0);
  await tarjeta.screenshot({ path: testInfo.outputPath('ganancia-falta-costo.png') });

  await tarjeta.getByRole('button', { name: 'Cargar costo de Módulo OLED', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Cargar costo', exact: true });
  await expect(dialog).toContainText('Módulo OLED');
  await expect(dialog.getByLabel('Costo por unidad')).toHaveValue('7.000');
  await expect(dialog.getByText('Es el costo actual del artículo en el inventario. Cambialo si en su momento pagaste otro precio.')).toBeVisible();
  await dialog.getByLabel('Costo por unidad').fill('8000');
  await dialog.getByRole('button', { name: 'Guardar costo', exact: true }).click();

  await expect(dialog).toHaveCount(0);
  await expect(tarjeta.getByTestId('ganancia-resultado')).toContainText('$ 42.000');
  await expect(tarjeta).toContainText('Costo de repuestos');
  await expect(tarjeta).not.toContainText('Falta el costo');
  await expect(tarjeta).toContainText('Todavía falta cobrar $ 40.000.');
  expect(costos).toEqual([{ costo: 8000 }]);
  await tarjeta.screenshot({ path: testInfo.outputPath('ganancia-calculada.png') });

  // Un costo mal cargado se corrige aunque la reparación ya esté entregada.
  await page.getByRole('button', { name: 'Cambiar costo de Módulo OLED', exact: true }).click();
  const correccion = page.getByRole('dialog', { name: 'Cambiar costo', exact: true });
  await expect(correccion.getByLabel('Costo por unidad')).toHaveValue('8.000');
  await correccion.getByLabel('Costo por unidad').fill('60000');
  await correccion.getByRole('button', { name: 'Guardar costo', exact: true }).click();
  await expect(tarjeta.getByTestId('ganancia-resultado')).toContainText('Pérdida');
  await expect(tarjeta.getByTestId('ganancia-resultado')).toContainText('$ 10.000');
  await page.screenshot({ path: testInfo.outputPath('ganancia-perdida.png'), fullPage: true });
});

test('ganancia: un empleado no ve la tarjeta ni ningún costo', async ({ page, context }) => {
  await seedAuth(context, futureToken('ROLE_USER'));
  await mockApi(page, {
    perfil: { ...defaultPerfil, usuario: { ...defaultPerfil.usuario, role: 'USER' } },
    repuestosReparacion: [{ id: 11, nombre: 'Módulo OLED', descripcion: null, precio: 20_000, cantidad: 1, reparacionId: 1 }],
  });

  await page.goto('/reparaciones/1');
  await expect(page.getByText('Total (con repuestos)')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Ganancia', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Cargar costo/ })).toHaveCount(0);
});
