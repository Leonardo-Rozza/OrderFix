import type { RefObject } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { motionAllowed } from './motion';

gsap.registerPlugin(useGSAP);

/**
 * Drops the `[data-drop-tag]` tags onto the rail and lets them swing to rest, once.
 * Only transforms move: the tags are already on screen in the prerendered page.
 */
export const useTagDrop = (scope: RefObject<HTMLElement | null>) => {
  useGSAP(
    () => {
      const root = scope.current;
      if (!root || !motionAllowed()) return;
      const tags = root.querySelectorAll('[data-drop-tag]');
      if (!tags.length) return;
      gsap.from(tags, {
        y: -28,
        rotation: (index: number) => (index % 2 ? -26 : 26),
        duration: 1.8,
        ease: 'elastic.out(1, 0.35)',
        stagger: { amount: 0.5 },
        clearProps: 'transform',
      });
    },
    { scope },
  );
};
