import { test, expect } from '@playwright/test';
import { futureToken, openAccountMenu, seedAuth } from './helpers';

const history = [{
  id: 1, documentoId: 7, tipo: 'TERMINOS', version: '2026-08', titulo: 'Condiciones de uso',
  sha256: 'a'.repeat(64), contexto: 'REGISTRO', aceptadoEn: '2026-08-03T15:00:00Z',
}];

// Navegador real y API simulada: no acredita habilitación ni datos de staging.
for (const role of ['ADMIN', 'USER'] as const) {
  for (const width of [1280, 320]) {
    test(`Cuenta ${role} en ${width}px: historial y contactos honestos`, async ({ page, context }, testInfo) => {
      await page.setViewportSize({ width, height: width === 320 ? 680 : 900 });
      const token = futureToken(`ROLE_${role}`);
      await seedAuth(context, token);
      const requests: string[] = [];
      let historyCalls = 0;
      await page.route((url) => url.pathname.startsWith('/api/'), async (route) => {
        const request = route.request();
        const url = new URL(request.url());
        requests.push(`${request.method()} ${url.pathname}`);
        expect(request.method()).toBe('GET');
        if (url.pathname === '/api/perfil') {
          expect(request.headers().authorization).toBe(`Bearer ${token}`);
          return route.fulfill({ json: {
            usuario: { id: role === 'ADMIN' ? 1 : 2, username: role === 'ADMIN' ? 'Ana Titular' : 'Beatriz Técnica',
              email: 'cuenta.personal.con.un.nombre.largo@taller-prueba.test', role, emailVerificado: true },
            taller: { id: 1, nombre: 'Taller de reparación de celulares del barrio', telefono: '+54 11 5555 0000' },
          } });
        }
        if (url.pathname === '/api/legales/aceptaciones') {
          expect(request.headers().authorization).toBe(`Bearer ${token}`);
          // Un error no debe presentarse como historial vacío.
          if (++historyCalls === 1) return route.fulfill({ status: 500, json: {} });
          return route.fulfill({ json: history });
        }
        return route.fulfill({ status: 500, json: { message: 'Solicitud inesperada en Cuenta' } });
      });

      await page.goto('/cuenta');
      await expect(page.getByRole('heading', { name: 'Tu cuenta' })).toBeVisible();
      await expect(page.getByText(/No pudimos consultar tu historial legal/)).toBeVisible();
      await expect(page.getByText('Todavía no aceptaste documentos.')).toHaveCount(0);
      await expect(page.locator('main').getByText('cuenta.personal.con.un.nombre.largo@taller-prueba.test', { exact: true })).toBeVisible();
      await expect(page.locator('main').getByText(role === 'ADMIN' ? 'Titular del taller' : 'Empleado', { exact: true })).toBeVisible();
      await expect(page.locator('a[href^="mailto:"]')).toHaveCount(0);
      if (role === 'USER') await expect(page.getByRole('link', { name: 'Dar de baja mi acceso' })).toBeVisible();
      await expect(page.getByRole('button', { name: /Cerrar taller|Exportar datos|Solicitar baja/i })).toHaveCount(0);

      await page.getByRole('button', { name: 'Reintentar historial' }).click();
      await expect(page.getByRole('link', { name: 'Leer Condiciones de uso versión 2026-08' })).toHaveAttribute('href', '/legales/7');
      expect(requests.filter((request) => request.includes('/suscripcion'))).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: testInfo.outputPath(`cuenta-${role}-${width}.png`) });

      if (width === 320) {
        const more = page.getByRole('button', { name: 'Más', exact: true });
        await expect(more).toHaveAttribute('aria-current', 'page');
        await more.click();
        await expect(page.getByRole('dialog').getByRole('link', { name: 'Cuenta', exact: true })).toHaveAttribute('aria-current', 'page');
        await page.keyboard.press('Escape');
      } else {
        await openAccountMenu(page);
        await expect(page.getByRole('group', { name: 'Cuenta', exact: true }).getByRole('link', { name: 'Cuenta', exact: true })).toHaveAttribute('aria-current', 'page');
      }
      await openAccountMenu(page);
      await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).click();
      await expect(page).toHaveURL(/\/login$/);
      await expect(page.getByRole('link', { name: /Leer Condiciones de uso/ })).toHaveCount(0);
    });
  }
}

test('un fallo comercial deja un acceso a Cuenta que valida el perfil', async ({ page, context }) => {
  await seedAuth(context);
  await page.route((url) => url.pathname.startsWith('/api/'), async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/perfil') return route.fulfill({ json: {
      usuario: { id: 1, username: 'Ana', email: 'ana@taller.test', role: 'ADMIN', emailVerificado: true },
      taller: { id: 1, nombre: 'Taller Uno', telefono: null },
    } });
    if (path === '/api/legales/aceptaciones') return route.fulfill({ json: [] });
    return route.fulfill({ status: 503, json: {} });
  });
  await page.goto('/dashboard');
  await page.getByRole('link', { name: 'Ir a Cuenta y privacidad' }).click();
  await expect(page).toHaveURL(/\/cuenta$/);
  await expect(page.getByRole('heading', { name: 'Tu cuenta' })).toBeVisible();
  await expect(page.getByText('Todavía no aceptaste documentos.')).toBeVisible();
});
