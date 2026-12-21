import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { applyPageMeta, PUBLIC_PAGES } from './pageMeta';

const template = readFileSync(resolve(__dirname, '../../index.html'), 'utf8');
const parse = (html: string) => new DOMParser().parseFromString(html, 'text/html');
const content = (doc: Document, selector: string) => doc.head.querySelector(selector)?.getAttribute('content');

describe('public page metadata', () => {
  it('keeps the landing entry identical to index.html', () => {
    const doc = parse(template);
    expect(PUBLIC_PAGES.landing.title).toBe(doc.title);
    expect(applyPageMeta(template, PUBLIC_PAGES.landing)).toContain(`<title>${doc.title}</title>`);
  });

  it.each(['funciones', 'precios'] as const)('writes the own metadata of /%s', (key) => {
    const page = PUBLIC_PAGES[key];
    const doc = parse(applyPageMeta(template, page));
    const url = `https://www.orden-fix.com.ar/${key}`;
    expect(doc.title).toBe(page.title);
    expect(doc.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(url);
    expect(content(doc, 'meta[name="description"]')).toBe(page.description);
    expect(content(doc, 'meta[property="og:url"]')).toBe(url);
    for (const selector of ['meta[property="og:title"]', 'meta[name="twitter:title"]']) {
      expect(content(doc, selector)).toBe(page.title);
    }
    for (const selector of ['meta[property="og:description"]', 'meta[name="twitter:description"]']) {
      expect(content(doc, selector)).toBe(page.description);
    }
  });

  it('gives every page a distinct title and description', () => {
    const pages = Object.values(PUBLIC_PAGES);
    expect(new Set(pages.map((p) => p.title)).size).toBe(3);
    expect(new Set(pages.map((p) => p.description)).size).toBe(3);
    expect(pages.map((p) => p.file)).toEqual(['index.html', 'funciones.html', 'precios.html']);
  });

  it('fails loudly when a tag is missing from the template', () => {
    expect(() => applyPageMeta('<html><head></head></html>', PUBLIC_PAGES.precios)).toThrow(/title/i);
  });
});
