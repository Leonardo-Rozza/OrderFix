import { useRef, type RefObject } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP);

const motionAllowed = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Entrance for the landing hero: the `[data-landing-enter]` blocks slide up a few
 * pixels. It never animates opacity on purpose: the page is prerendered, so the
 * text is already on screen when React takes over and must not blink. Without JS,
 * animation support or with reduced motion nothing runs and the markup is final.
 */
export const useLandingEntrance = (): RefObject<HTMLDivElement | null> => {
  const scope = useRef<HTMLDivElement | null>(null);

  useGSAP(
    () => {
      const root = scope.current;
      if (!root || !motionAllowed()) return;
      const blocks = root.querySelectorAll('[data-landing-enter]');
      if (!blocks.length) return;
      gsap.from(blocks, { y: 14, duration: 0.6, stagger: 0.08, ease: 'power3.out', clearProps: 'transform' });
    },
    { scope },
  );

  return scope;
};
