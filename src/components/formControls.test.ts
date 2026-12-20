import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { inputClass } from './ui';

it('lets the text utilities of buttons and fields win: the font reset lives inside the base layer', () => {
  const css = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8');
  const layered = css.slice(css.indexOf('@layer base {'));
  expect(layered).toMatch(/button,\s*input,\s*select,\s*textarea \{ font: inherit; \}/);
  expect(css.match(/font: inherit/g)).toHaveLength(1);
});

it('does not paint a select as read-only: `:read-only` matches every select', () => {
  const classes = inputClass().split(' ');
  expect(classes.filter((name) => name.startsWith('read-only:'))).toEqual([]);
  expect(classes).toContain('[&:read-only:not(select)]:bg-surface-2');
});
