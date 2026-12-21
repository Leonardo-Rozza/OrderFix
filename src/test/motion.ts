import { vi } from 'vitest';

/** Stubs `matchMedia` so queries match a desktop screen, with or without reduced motion. */
export const stubMotion = ({ reduce }: { reduce: boolean }) =>
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: reduce ? query.includes('reduce') && !query.includes('no-preference') : !/prefers-reduced-motion:\s*reduce/.test(query),
    media: query,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
