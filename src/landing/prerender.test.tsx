import { describe, expect, it } from 'vitest';
import { renderPages } from './prerender';

describe('renderPages', () => {
  it('renders the three public pages, each with its own single h1 and nothing hidden', () => {
    const pages = renderPages();
    expect(pages.map((p) => p.page.file)).toEqual(['index.html', 'funciones.html', 'precios.html']);
    const headings = pages.map(({ markup }) => {
      expect(markup.match(/<h1[\s>]/g)).toHaveLength(1);
      expect(markup).not.toMatch(/opacity:\s*0[;"]/);
      return /<h1[^>]*>(.*?)<\/h1>/s.exec(markup)?.[1];
    });
    expect(new Set(headings).size).toBe(3);
  });
});
