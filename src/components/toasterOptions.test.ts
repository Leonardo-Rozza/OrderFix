import { describe, expect, it } from 'vitest';
import { toasterContainerStyle, toasterOptions } from './toasterOptions';

describe('toasterOptions', () => {
  it('styles toasts only with theme tokens so they follow light and dark', () => {
    const style = toasterOptions.style as Record<string, string>;
    expect(style.background).toBe('var(--surface)');
    expect(style.color).toBe('var(--text)');
    expect(style.border).toBe('1px solid var(--border)');
    expect(style.borderRadius).toBe('var(--r-md)');
    expect(style.boxShadow).toBe('var(--shadow-md)');
    expect(JSON.stringify(toasterOptions)).not.toMatch(/#[0-9a-f]{3,8}/i);
    expect(toasterOptions.duration).toBe(3500);
  });

  it('offsets the toast container below the 64px top bar and mobile header', () => {
    expect(toasterContainerStyle.top).toBe(72);
  });
});
