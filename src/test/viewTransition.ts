import { vi } from 'vitest';

/** jsdom has no View Transitions API: this stand-in runs the update right away. Returns the spy and its cleanup. */
export const stubViewTransition = () => {
  const start = vi.fn((update: () => void | Promise<void>) => {
    const done = Promise.resolve(update());
    return { finished: done, ready: done, updateCallbackDone: done, skipTransition: () => undefined };
  });
  Object.defineProperty(document, 'startViewTransition', { configurable: true, value: start });
  return { start, restore: () => { Reflect.deleteProperty(document, 'startViewTransition'); } };
};
