import { useEffect, useState } from 'react';

/** The band of the viewport that decides which section the reader is on. */
const READING_BAND = '-20% 0px -60% 0px';

/** Id of the first of `ids` crossing the reading band; keeps the last one between sections. */
export const useCurrentSection = (ids: string[]) => {
  const [current, setCurrent] = useState<string>();

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const onScreen = new Set<string>();
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(({ target, isIntersecting }) => {
        if (isIntersecting) onScreen.add(target.id);
        else onScreen.delete(target.id);
      });
      const first = ids.find((id) => onScreen.has(id));
      if (first) setCurrent(first);
    }, { rootMargin: READING_BAND });
    ids.forEach((id) => {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    });
    return () => observer.disconnect();
  }, [ids]);

  return current;
};
