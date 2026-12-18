import { useLayoutEffect } from 'react';
import { syncThemeColor } from '../../store/theme.store';

const AUTH_PAGE_CLASS = 'auth-page';

/**
 * The auth layout paints its own dark background, but the browser chrome around
 * it reads the page: mobile Safari shows the <html>/<body> background under its
 * floating toolbars and Android Chrome tints its bars with `theme-color`. While an
 * auth screen is mounted, both follow the auth background; on leave they go back
 * to the effective theme (`syncThemeColor` also keeps the override while this is mounted).
 */
export const useAuthPageChrome = () => {
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.add(AUTH_PAGE_CLASS);

    syncThemeColor();

    return () => {
      root.classList.remove(AUTH_PAGE_CLASS);
      syncThemeColor();
    };
  }, []);
};
