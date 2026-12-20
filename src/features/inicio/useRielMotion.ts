import { useRef, type PointerEvent, type RefObject } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP);

const FASE_GAP = 0.13; // seconds the bar takes to reach the next stage
const SWING = { few: 30, many: 12 }; // degrees; a packed stage swings less, so its tags do not cross
const NUDGE = { few: 7, many: 3 };
const PENDULUM = 'elastic.out(1, 0.38)';

/** The tags are hung once per load of the app, not on every visit to Inicio. */
let alreadyHung = false;

const motionAllowed = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const tagsOf = (fase: Element) => Array.from(fase.querySelectorAll<HTMLElement>('[data-riel-tag]'));
const restAngle = (tag: HTMLElement) => parseFloat(tag.style.getPropertyValue('--giro')) || 0;
const isPacked = (fase: Element) => fase.querySelector('[data-riel-packed]') !== null;

const isRunning = (tl: gsap.core.Timeline | null | undefined) => tl != null && tl.progress() < 1;

interface RielMotion {
  scope: RefObject<HTMLDivElement | null>;
  /** Lets the tags of a stage swing a little when the mouse comes over it. */
  nudge: (event: PointerEvent<HTMLElement>) => void;
}

/**
 * Motion of the workshop rail: the bar is drawn across the stages and, as it reaches each one,
 * its tags drop on it and swing like a pendulum until they rest. It only moves transforms and
 * opacity, and every tween starts FROM the hidden state: without animation support or with
 * reduced motion the markup is already final and nothing runs.
 */
export const useRielMotion = (ready: boolean): RielMotion => {
  const scope = useRef<HTMLDivElement | null>(null);
  const entrance = useRef<gsap.core.Timeline | null>(null);
  const swings = useRef(new WeakMap<Element, gsap.core.Timeline>());

  useGSAP(
    () => {
      const root = scope.current;
      if (!root || !ready || alreadyHung || !motionAllowed()) return;
      alreadyHung = true;

      const tl = gsap.timeline();
      entrance.current = tl;
      root.querySelectorAll('[data-riel-fase]').forEach((fase, index) => {
        const at = index * FASE_GAP;
        const bar = fase.querySelector('[data-riel-bar]');
        if (bar) tl.from(bar, { scaleX: 0, duration: FASE_GAP, ease: 'none', clearProps: 'transform' }, at);

        const tags = tagsOf(fase);
        if (!tags.length) return;
        // The whole stage takes the same time with two tags or with thirty.
        const stagger = { amount: Math.min(0.3, tags.length * 0.06) };
        tl.from(tags, { opacity: 0, duration: 0.15, stagger, clearProps: 'opacity' }, at + 0.06);
        tl.from(tags, {
          rotation: `+=${isPacked(fase) ? SWING.many : SWING.few}`,
          duration: 1.5, ease: PENDULUM, stagger, clearProps: 'transform',
        }, at + 0.06);
      });
    },
    { scope, dependencies: [ready] },
  );

  // If Inicio closes midway the swing ends by itself a second later, on nodes nobody sees.
  const nudge = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType !== 'mouse' || !motionAllowed()) return;
    const fase = event.currentTarget;
    const tags = tagsOf(fase);
    // Never interrupts the entrance, nor a swing still going on: both move the same property.
    if (!tags.length || isRunning(entrance.current) || isRunning(swings.current.get(fase))) return;
    const push = isPacked(fase) ? NUDGE.many : NUDGE.few;
    const stagger = { amount: Math.min(0.12, tags.length * 0.03) };
    const swing = gsap.timeline()
      .to(tags, { rotation: `+=${push}`, duration: 0.14, ease: 'power2.out', stagger })
      .to(tags, {
        rotation: (_index: number, tag: HTMLElement) => restAngle(tag),
        duration: 1.2, ease: PENDULUM, stagger, clearProps: 'transform',
      }, 0.14);
    swings.current.set(fase, swing);
  };

  return { scope, nudge };
};
