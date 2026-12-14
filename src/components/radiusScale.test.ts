import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const css = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8');
const px = (name: string) => Number(new RegExp(`--${name}:\\s*(\\d+)px`).exec(css)?.[1]);

describe('radius scale', () => {
  it('is strictly increasing with controls at 12px and cards at 18px', () => {
    const scale = ['r-sm', 'r-md', 'r-lg', 'r-xl', 'r-2xl'].map(px);
    expect(scale).toEqual([8, 12, 14, 16, 18]);
    expect(css).toMatch(/--radius-xl:\s*var\(--r-xl\)/);
    expect(css).toMatch(/--radius-2xl:\s*var\(--r-2xl\)/);
  });
});
