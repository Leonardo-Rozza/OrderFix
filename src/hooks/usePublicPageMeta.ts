import { useEffect } from 'react';

const addMeta = (name: string, content: string) => {
  const meta = document.createElement('meta');
  meta.name = name;
  meta.content = content;
  document.head.appendChild(meta);
  return meta;
};

/**
 * Páginas con un código secreto en la URL: que no se indexen ni filtren la URL
 * por referrer mientras están montadas, y con el título que se pasa.
 */
export const usePublicPageMeta = (title: string) => {
  useEffect(() => {
    const robots = addMeta('robots', 'noindex');
    const referrer = addMeta('referrer', 'no-referrer');
    return () => {
      robots.remove();
      referrer.remove();
    };
  }, []);

  useEffect(() => {
    const previous = document.title;
    document.title = title;
    return () => {
      document.title = previous;
    };
  }, [title]);
};
