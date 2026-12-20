import { useSyncExternalStore } from 'react';

/** Follows a CSS media query. Without `matchMedia` (tests, old browsers) it answers `fallback`. */
export const useMediaQuery = (query: string, fallback = true): boolean => useSyncExternalStore(
  (notify) => {
    const media = window.matchMedia?.(query);
    media?.addEventListener?.('change', notify);
    return () => media?.removeEventListener?.('change', notify);
  },
  () => window.matchMedia?.(query).matches ?? fallback,
  () => fallback,
);
