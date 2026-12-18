import { useEffect } from 'react';

const BRAND = 'OrdenFix';

interface PageTitleOptions {
  /** Append " · OrdenFix". Turn off for titles that already name their own context. */
  brand?: boolean;
}

/** Sets `document.title` while the page is mounted and restores the previous one on leave. */
export const usePageTitle = (title: string | undefined, { brand = true }: PageTitleOptions = {}) => {
  useEffect(() => {
    if (!title) return;
    const previous = document.title;
    document.title = brand ? `${title} · ${BRAND}` : title;
    return () => {
      document.title = previous;
    };
  }, [title, brand]);
};
