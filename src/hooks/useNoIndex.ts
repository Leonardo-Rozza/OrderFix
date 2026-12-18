import { useEffect } from 'react';

const addMeta = (name: string, content: string) => {
  const meta = document.createElement('meta');
  meta.name = name;
  meta.content = content;
  document.head.appendChild(meta);
  return meta;
};

/**
 * Pages with a secret code in the URL (tracking, reset, invitation, email
 * verification): not indexed and not leaked through the referrer while mounted.
 */
export const useNoIndex = () => {
  useEffect(() => {
    const robots = addMeta('robots', 'noindex, nofollow');
    const referrer = addMeta('referrer', 'no-referrer');
    return () => {
      robots.remove();
      referrer.remove();
    };
  }, []);
};
