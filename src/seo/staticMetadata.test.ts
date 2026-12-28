import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(__dirname, '../..');
const read = (file: string) => readFileSync(resolve(root, file), 'utf8');

const parseHead = () => new DOMParser().parseFromString(read('index.html'), 'text/html');

const meta = (doc: Document, key: 'name' | 'property', value: string) =>
  doc.head.querySelector<HTMLMetaElement>(`meta[${key}="${value}"]`)?.content;

const pngSize = (file: string) => {
  const buf = readFileSync(resolve(root, file));
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
};

describe('index.html share metadata', () => {
  const doc = parseHead();

  it('is Argentine Spanish with a descriptive title and description', () => {
    expect(doc.documentElement.lang).toBe('es-AR');
    expect(doc.title).toBe('OrdenFix — Gestión de taller de reparaciones');
    expect(meta(doc, 'name', 'description')).toMatch(/reparaciones.*clientes.*cobros/i);
  });

  it('declares icons, manifest and canonical link', () => {
    const href = (selector: string) => doc.head.querySelector(selector)?.getAttribute('href');
    expect(href('link[rel="icon"][type="image/svg+xml"]')).toBe('/favicon.svg');
    expect(href('link[rel="icon"][sizes="48x48"]')).toBe('/favicon.ico');
    expect(href('link[rel="apple-touch-icon"]')).toBe('/apple-touch-icon.png');
    expect(href('link[rel="manifest"]')).toBe('/site.webmanifest');
    expect(href('link[rel="canonical"]')).toBe('https://www.orden-fix.com.ar/');
  });

  it('declares Open Graph and Twitter tags with an absolute image', () => {
    expect(meta(doc, 'property', 'og:type')).toBe('website');
    expect(meta(doc, 'property', 'og:site_name')).toBe('OrdenFix');
    expect(meta(doc, 'property', 'og:locale')).toBe('es_AR');
    expect(meta(doc, 'property', 'og:url')).toBe('https://www.orden-fix.com.ar/');
    expect(meta(doc, 'property', 'og:title')).toBe('OrdenFix — Gestión de taller de reparaciones');
    expect(meta(doc, 'property', 'og:description')).toMatch(/14 días gratis/);
    expect(meta(doc, 'property', 'og:image')).toBe('https://www.orden-fix.com.ar/og-image.png');
    expect(meta(doc, 'property', 'og:image:width')).toBe('1200');
    expect(meta(doc, 'property', 'og:image:height')).toBe('630');
    expect(meta(doc, 'property', 'og:image:alt')).toBeTruthy();
    expect(meta(doc, 'name', 'twitter:card')).toBe('summary_large_image');
    expect(meta(doc, 'name', 'twitter:title')).toBeTruthy();
    expect(meta(doc, 'name', 'twitter:description')).toBeTruthy();
    expect(meta(doc, 'name', 'twitter:image')).toBe('https://www.orden-fix.com.ar/og-image.png');
  });
});

describe('index.html structured data', () => {
  const doc = parseHead();
  const block = doc.head.querySelector('script[type="application/ld+json"]');

  it('declares a SoftwareApplication without any PRO price', () => {
    expect(block).not.toBeNull();
    const data = JSON.parse(block?.textContent ?? '{}');
    expect(data).toMatchObject({
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: 'OrdenFix',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      url: 'https://www.orden-fix.com.ar/',
      inLanguage: 'es-AR',
    });
    expect(data.description).toBeTruthy();
    expect(data.offers).toMatchObject({ '@type': 'Offer', price: '0', priceCurrency: 'ARS' });
    expect(JSON.stringify(data)).not.toMatch(/PRO/);
  });
});

describe('static icon assets', () => {
  it('ships every referenced file with the right dimensions', () => {
    expect(pngSize('public/og-image.png')).toEqual({ width: 1200, height: 630 });
    expect(pngSize('public/apple-touch-icon.png')).toEqual({ width: 180, height: 180 });
    expect(pngSize('public/icon-192.png')).toEqual({ width: 192, height: 192 });
    expect(pngSize('public/icon-512.png')).toEqual({ width: 512, height: 512 });
    expect(pngSize('public/icon-maskable-512.png')).toEqual({ width: 512, height: 512 });
  });

  it('packs 16, 32 and 48 pixel images in favicon.ico', () => {
    const ico = readFileSync(resolve(root, 'public/favicon.ico'));
    expect(ico.readUInt16LE(2)).toBe(1);
    const count = ico.readUInt16LE(4);
    const sizes = Array.from({ length: count }, (_, i) => ico.readUInt8(6 + i * 16));
    expect(sizes).toEqual([16, 32, 48]);
  });

  it('declares a manifest that points at existing icons', () => {
    const manifest = JSON.parse(read('public/site.webmanifest'));
    expect(manifest).toMatchObject({
      name: 'OrdenFix',
      short_name: 'OrdenFix',
      start_url: '/dashboard',
      display: 'standalone',
      background_color: '#16171A',
      theme_color: '#16171A',
      lang: 'es-AR',
    });
    const purposes = manifest.icons.map((i: { purpose?: string }) => i.purpose ?? 'any');
    expect(purposes).toContain('maskable');
    for (const icon of manifest.icons) {
      expect(existsSync(resolve(root, 'public', icon.src.replace(/^\//, '')))).toBe(true);
    }
  });
});

describe('vercel.json static serving', () => {
  const vercel = JSON.parse(read('vercel.json'));

  it('caches the share image and icons and types the manifest', () => {
    const rule = (source: string) => vercel.headers.find((h: { source: string }) => h.source === source);
    const og = rule('/(og-image.png|apple-touch-icon.png|icon-192.png|icon-512.png|icon-maskable-512.png|favicon.ico)');
    expect(og.headers).toContainEqual({ key: 'Cache-Control', value: 'public, max-age=86400' });
    const manifest = rule('/site.webmanifest');
    expect(manifest.headers).toContainEqual({ key: 'Content-Type', value: 'application/manifest+json' });
  });
});

describe('vercel.json app shell', () => {
  const vercel = JSON.parse(read('vercel.json'));

  it('rewrites every unknown path to the app shell, never to the prerendered landing', () => {
    expect(vercel.rewrites.at(-1)).toEqual({ source: '/(.*)', destination: '/app.html' });
  });

  it('serves each prerendered public page before the catch-all', () => {
    expect(vercel.rewrites.slice(0, -1)).toEqual([
      { source: '/funciones', destination: '/funciones.html' },
      { source: '/precios', destination: '/precios.html' },
    ]);
  });

  it('keeps the security and token-page header blocks', () => {
    const sources = vercel.headers.map((h: { source: string }) => h.source);
    for (const source of ['/(.*)', '/seguimiento/(.*)', '/reset-password(.*)', '/invitacion(.*)', '/verificar-email(.*)']) {
      expect(sources).toContain(source);
    }
  });
});

describe('crawler files', () => {
  it('robots.txt allows the public pages, blocks the app and points at the sitemap', () => {
    const lines = read('public/robots.txt').split('\n').map((l) => l.trim());
    expect(lines).toContain('User-agent: *');
    for (const path of ['/', '/funciones', '/precios', '/register', '/login', '/terminos', '/privacidad', '/legales/', '/baja', '/arrepentimiento']) {
      expect(lines).toContain(`Allow: ${path}`);
    }
    for (const path of ['/dashboard', '/clientes', '/equipos', '/reparaciones', '/repuestos', '/inventario', '/caja', '/ganancias', '/numeros', '/usuarios', '/planes', '/cuenta', '/suscripcion', '/seguimiento/', '/reset-password', '/invitacion', '/verificar-email']) {
      expect(lines).toContain(`Disallow: ${path}`);
    }
    expect(lines).toContain('Sitemap: https://www.orden-fix.com.ar/sitemap.xml');
  });

  it('sitemap.xml lists only the indexable public pages', () => {
    const xml = new DOMParser().parseFromString(read('public/sitemap.xml'), 'application/xml');
    const urls = Array.from(xml.querySelectorAll('url > loc')).map((n) => n.textContent);
    expect(urls).toEqual([
      'https://www.orden-fix.com.ar/',
      'https://www.orden-fix.com.ar/funciones',
      'https://www.orden-fix.com.ar/precios',
      'https://www.orden-fix.com.ar/register',
      'https://www.orden-fix.com.ar/login',
      'https://www.orden-fix.com.ar/terminos',
      'https://www.orden-fix.com.ar/privacidad',
    ]);
  });
});
