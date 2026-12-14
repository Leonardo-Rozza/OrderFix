import { useRef, type RefObject } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP);

const LAYER_GAP = 80; // distance between exploded layers, in SVG user units
const STACK_SIZE = 4;
const SHEET_START = 0.1; // seconds; the sheet runs alongside the phone assembly

const motionAllowed = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The sheet's content blocks: its single wrapper's children, or its direct children. */
const sheetBlocks = (root: HTMLElement): Element[] => {
  const children = Array.from(root.querySelector('[data-auth-sheet]')?.children ?? []);
  return children.length === 1 ? Array.from(children[0].children) : children;
};

const layerOrder = (layer: Element) => Number(layer.getAttribute('data-auth-layer'));

/**
 * Entrance animation for the auth screens: the phone layers rise from a stacked
 * state into their exploded positions, the leader lines draw in, the labels and
 * headline fade up while the sheet content staggers in from the start, so the
 * form is usable at once. Every tween animates FROM a
 * hidden state, so without JS, animation support or with reduced motion the
 * markup already shows the final state and nothing runs.
 */
export const useAuthEntrance = (): RefObject<HTMLDivElement | null> => {
  const scope = useRef<HTMLDivElement | null>(null);

  useGSAP(
    () => {
      const root = scope.current;
      if (!root || !motionAllowed()) return;

      const layers = Array.from(root.querySelectorAll('[data-auth-layer]')).sort((a, b) => layerOrder(b) - layerOrder(a));
      const trace = root.querySelectorAll('[data-auth-trace]');
      const leaders = root.querySelectorAll('[data-auth-leader]');
      const labels = root.querySelectorAll('[data-auth-label]');
      const headline = root.querySelectorAll('[data-auth-headline]');
      const blocks = sheetBlocks(root);

      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
      layers.forEach((layer, index) => {
        tl.from(layer, { y: (STACK_SIZE - layerOrder(layer)) * LAYER_GAP, opacity: 0, duration: 0.9, clearProps: 'all' }, index * 0.18);
      });
      if (trace.length) tl.fromTo(trace, { strokeDasharray: 900, strokeDashoffset: 900 }, { strokeDashoffset: 0, duration: 1.2, ease: 'power1.out', clearProps: 'strokeDasharray,strokeDashoffset' }, 0.5);
      if (leaders.length) tl.fromTo(leaders, { strokeDasharray: '80 80', strokeDashoffset: 80 }, { strokeDashoffset: 0, duration: 0.5, ease: 'power1.out', clearProps: 'strokeDasharray,strokeDashoffset' }, 0.9);
      if (labels.length) tl.from(labels, { opacity: 0, x: -10, duration: 0.4, stagger: 0.08, clearProps: 'all' }, 1.0);
      if (headline.length) tl.from(headline, { opacity: 0, y: 12, duration: 0.5, stagger: 0.1, clearProps: 'all' }, 1.0);
      // The form must be usable at once: it never waits for the illustration.
      if (blocks.length) tl.from(blocks, { opacity: 0, y: 10, duration: 0.45, stagger: 0.06, clearProps: 'all' }, SHEET_START);
    },
    { scope },
  );

  return scope;
};
