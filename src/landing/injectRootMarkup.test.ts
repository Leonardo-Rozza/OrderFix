import { describe, expect, it } from 'vitest';
import { injectRootMarkup } from './injectRootMarkup';

const shell = '<!doctype html><html><head><title>T</title><meta name="description" content="d" /></head><body><div id="root"></div><script type="module" src="/a.js"></script></body></html>';

describe('injectRootMarkup', () => {
  it('puts the markup inside the root div and leaves everything else untouched', () => {
    const out = injectRootMarkup(shell, '<main>Hola</main>');
    expect(out).toContain('<div id="root"><main>Hola</main></div>');
    expect(out).toContain('<head><title>T</title><meta name="description" content="d" /></head>');
    expect(out).toContain('<script type="module" src="/a.js"></script>');
  });

  it('does not interpret $ patterns in the markup', () => {
    expect(injectRootMarkup(shell, '<p>$& $1 $$</p>')).toContain('<div id="root"><p>$& $1 $$</p></div>');
  });

  it('fails loudly when the root div is missing', () => {
    expect(() => injectRootMarkup('<html><body></body></html>', '<p/>')).toThrow(/root/i);
  });

  it('fails loudly when the root div is not empty, so a double run cannot stack markup', () => {
    const once = injectRootMarkup(shell, '<p>1</p>');
    expect(() => injectRootMarkup(once, '<p>2</p>')).toThrow(/root/i);
  });
});
