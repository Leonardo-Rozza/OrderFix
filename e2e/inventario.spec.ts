import { test, expect } from '@playwright/test';
import { mockApi, seedAuth } from './helpers';

test('inventario: crea un artículo nuevo', async ({ page, context }) => {
  await seedAuth(context);
  await mockApi(page, { articulos: [] }); // suscripción por defecto = inventario habilitado

  await page.goto('/inventario');

  await page.getByRole('button', { name: /nuevo artículo/i }).click();
  await expect(page.getByRole('heading', { name: 'Nuevo artículo' })).toBeVisible();

  await page.getByLabel(/^nombre/i).fill('Pantalla iPhone 11');
  await page.getByLabel(/precio venta/i).fill('45000');

  const reqPromise = page.waitForRequest(
    (r) => r.url().endsWith('/api/inventario') && r.method() === 'POST'
  );
  await page.getByRole('button', { name: /crear artículo/i }).click();

  const req = await reqPromise;
  expect(req.postDataJSON()).toMatchObject({ nombre: 'Pantalla iPhone 11', precio: 45000 });

  // El modal se cierra tras crear
  await expect(page.getByRole('button', { name: /crear artículo/i })).toBeHidden();
});

const articuloBase = {
  descripcion: null,
  sku: 'PANT-IP11',
  precio: 45000,
  costo: null,
  stock: 4,
  stockMinimo: 1,
  activo: true,
  enUso: false,
  stockBajo: false,
};

test('inventario: archiva un artículo desde la lista y deja de verse', async ({ page, context }) => {
  await seedAuth(context);
  await mockApi(page, { articulos: [] });
  let archivado = false;

  await page.route((url) => url.pathname === '/api/inventario', async (route) => {
    if (route.request().method() !== 'GET') return route.fallback();
    const content = archivado ? [] : [{ ...articuloBase, id: 7, nombre: 'Pantalla iPhone 11' }];
    return route.fulfill({
      json: { content, page: { size: 20, number: 0, totalElements: content.length, totalPages: 1 } },
    });
  });
  await page.route((url) => url.pathname === '/api/inventario/7/archivo', async (route) => {
    archivado = true;
    return route.fulfill({ json: { ...articuloBase, id: 7, nombre: 'Pantalla iPhone 11', activo: false } });
  });

  await page.goto('/inventario');
  await expect(page.getByText('Pantalla iPhone 11')).toBeVisible();

  await page.getByRole('button', { name: 'Archivar', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Archivar artículo' });
  await expect(dialog).toContainText('lo podés reactivar cuando quieras');
  await dialog.getByRole('button', { name: 'Archivar', exact: true }).click();

  await expect(dialog).toBeHidden();
  await expect(page.getByText('Pantalla iPhone 11')).toBeHidden();
});

test('inventario: el historial muestra el ajuste y el uso en una orden con su enlace', async ({ page, context }) => {
  await seedAuth(context);
  await mockApi(page, { articulos: [{ ...articuloBase, id: 7, nombre: 'Pantalla iPhone 11' }] });

  await page.route((url) => url.pathname === '/api/inventario/7/movimientos', async (route) => route.fulfill({
    json: {
      content: [
        {
          id: 2, tipo: 'REPUESTO_AGREGADO', delta: -1, stockResultante: 4, motivo: null,
          reparacionId: 31, numeroOrden: '0031', usuario: 'admin@mvgr.com', fecha: '2026-12-14T11:00:00',
        },
        {
          id: 1, tipo: 'AJUSTE', delta: 5, stockResultante: 5, motivo: 'compra mayorista',
          reparacionId: null, numeroOrden: null, usuario: 'admin@mvgr.com', fecha: '2026-12-14T09:00:00',
        },
      ],
      page: { size: 10, number: 0, totalElements: 2, totalPages: 1 },
    },
  }));

  await page.goto('/inventario');
  await page.getByRole('button', { name: 'Movimientos', exact: true }).click();

  const dialog = page.getByRole('dialog', { name: 'Movimientos · Pantalla iPhone 11' });
  await expect(dialog.getByText('Usado en reparación')).toBeVisible();
  await expect(dialog.getByRole('link', { name: /Reparación 0031/ })).toHaveAttribute('href', '/reparaciones/31');
  await expect(dialog.getByText('compra mayorista')).toBeVisible();
  await expect(dialog.getByLabel('Suma 5')).toHaveText('+5');
  await expect(dialog.getByLabel('Resta 1')).toHaveText('−1');
});
