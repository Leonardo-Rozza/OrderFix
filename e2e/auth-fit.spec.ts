import { expect, test, type Page } from '@playwright/test';
import { mockApi } from './helpers';
import { stubGoogleIdentity } from './googleStub';

const legalDocument = {
  id: 7, tipo: 'TERMINOS', version: '1.0', titulo: 'Términos y Condiciones',
  sha256: 'a'.repeat(64), publicadoEn: '2026-12-11T12:00:00Z', contenido: '# Texto',
};

// Worst case for height: Google section on and the legal checkbox present.
const prepare = async (page: Page) => {
  await mockApi(page);
  await stubGoogleIdentity(page);
  await page.route('http://localhost:8080/api/legales/documentos', (route) => route.fulfill({ json: [legalDocument] }));
};

const overflow = (page: Page) => page.evaluate(() => {
  const root = document.documentElement;
  const inner = [...document.querySelectorAll('body *')].filter((element) =>
    ['auto', 'scroll'].includes(getComputedStyle(element).overflowY) && element.scrollHeight > element.clientHeight + 1);
  return { page: root.scrollHeight - root.clientHeight, inner: inner.length };
});

test.describe('auth screens fit short desktop viewports without scrolling', () => {
  const onlyChromium = (projectName: string) => test.skip(projectName !== 'chromium', 'desktop viewport sizes only');

  for (const size of [{ width: 1280, height: 600 }, { width: 1366, height: 640 }, { width: 1440, height: 790 }]) {
    for (const path of ['/login', '/register']) {
      test(`${path} at ${size.width}x${size.height} has no vertical scroll`, async ({ page }, testInfo) => {
        onlyChromium(testInfo.project.name);
        await prepare(page);
        await page.setViewportSize(size);
        await page.goto(path);
        await page.locator('h1').waitFor();
        if (path === '/register') await expect(page.getByLabel(/^Acepto/)).toBeVisible();
        expect(await overflow(page)).toEqual({ page: 0, inner: 0 });
      });
    }
  }

  test('a tall desktop viewport keeps the full-size heading', async ({ page }, testInfo) => {
    onlyChromium(testInfo.project.name);
    await prepare(page);
    await page.setViewportSize({ width: 1920, height: 1050 });
    await page.goto('/login');
    await expect(page.locator('h1')).toHaveCSS('font-size', '34px');
    await page.setViewportSize({ width: 1280, height: 600 });
    await expect(page.locator('h1')).toHaveCSS('font-size', '26px');
  });
});

test('sign-in fits between the bars of Chrome on an iPhone without scrolling', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'sets its own viewport');
  await prepare(page);
  await page.route('http://localhost:8080/api/legales/documentos', (route) => route.fulfill({ json: [] }));
  for (const size of [{ width: 393, height: 660 }, { width: 375, height: 630 }]) {
    await page.setViewportSize(size);
    await page.goto('/login');
    await expect(page.getByRole('button', { name: /Google/ })).toBeVisible();
    expect(await overflow(page)).toEqual({ page: 0, inner: 0 });
  }
});
