import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const css = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8');
const reducedMotion = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));

describe('section change styles', () => {
  it('keeps the cross-fade and the sliding mark short', () => {
    expect(css).toMatch(/::view-transition-group\(root\)\s*\{\s*animation-duration:\s*160ms/);
    expect(css).toMatch(/::view-transition-group\(nav-active\)\s*\{\s*animation-duration:\s*220ms/);
  });

  it('turns both off with reduced motion', () => {
    expect(reducedMotion).toMatch(
      /::view-transition-group\(\*\),\s*::view-transition-old\(\*\),\s*::view-transition-new\(\*\)\s*\{\s*animation:\s*none !important;/,
    );
  });
});
