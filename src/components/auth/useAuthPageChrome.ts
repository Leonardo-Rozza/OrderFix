import { useLayoutEffect } from 'react';

const AUTH_PAGE_CLASS = 'auth-page';
const AUTH_THEME_COLOR = '#16171a';

/**
 * The auth layout paints its own dark background, but the browser chrome around
 * it reads the page: mobile Safari shows the <html>/<body> background under its
 * floating toolbars and Android Chrome tints its bars with `theme-color`. While an
 * auth screen is mounted, both follow the auth background; on leave they go back
 * to the app's values.
 */
export const useAuthPageChrome = () => {
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.add(AUTH_PAGE_CLASS);

    const meta = document.head.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const previousColor = meta?.content;
    if (meta) meta.content = AUTH_THEME_COLOR;

    return () => {
      root.classList.remove(AUTH_PAGE_CLASS);
      if (meta && previousColor !== undefined) meta.content = previousColor;
    };
  }, []);
};
