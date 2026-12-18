import { useEffect } from 'react';
import { syncThemeClass, syncThemeColor, useThemeStore } from '../store/theme.store';

/**
 * Mounted once at the root, so every page (auth and public ones included) paints
 * the effective theme, keeps `theme-color` in step and, in "system" mode, follows
 * OS changes live.
 */
export const ThemeBootstrapper = () => {
  const theme = useThemeStore((state) => state.theme);
  const syncSystemTheme = useThemeStore((state) => state.syncSystemTheme);

  useEffect(() => {
    syncThemeClass(theme);
    syncThemeColor(theme);
  }, [theme]);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    // The OS may have changed between module load and mount.
    syncSystemTheme();
    mediaQuery.addEventListener('change', syncSystemTheme);
    return () => mediaQuery.removeEventListener('change', syncSystemTheme);
  }, [syncSystemTheme]);

  return null;
};
