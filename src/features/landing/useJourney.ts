import type { RefObject } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import type { ScrollTrigger as ScrollTriggerType } from 'gsap/ScrollTrigger';

gsap.registerPlugin(useGSAP);

/** Wide and tall enough for the pinned section to fit the viewport, and motion allowed. */
const PINNED_QUERY = '(min-width: 1024px) and (min-height: 700px) and (prefers-reduced-motion: no-preference)';

/**
 * Pins the section and drives one tag along the rail with the scroll: it swings with the
 * scroll speed and the stage under it becomes the active one. Returns its own teardown.
 */
const pinJourney = (root: HTMLElement, ScrollTrigger: typeof ScrollTriggerType) => {
  const pin = root.querySelector<HTMLElement>('[data-journey-pin]');
  const track = root.querySelector<HTMLElement>('[data-journey-track]');
  const tag = root.querySelector<HTMLElement>('[data-journey-tag]');
  const stages = Array.from(root.querySelectorAll<HTMLElement>('[data-journey-stage]'));
  if (!pin || !track || !tag || !stages.length) return undefined;

  root.dataset.journey = 'pinned';
  let active = -1;
  const show = (index: number) => {
    if (index === active) return;
    active = index;
    stages.forEach((stage, i) => stage.toggleAttribute('data-active', i === index));
    tag.style.setProperty('--color', stages[index].style.getPropertyValue('--color'));
  };
  show(0);

  const trigger = ScrollTrigger.create({
    trigger: pin,
    pin,
    start: 'top top',
    end: () => `+=${stages.length * window.innerHeight * 0.55}`,
    scrub: true,
    invalidateOnRefresh: true,
    onUpdate: (self: ScrollTriggerType) => {
      gsap.set(tag, { x: self.progress * (track.clientWidth - tag.offsetWidth) });
      show(Math.round(self.progress * (stages.length - 1)));
      const tilt = gsap.utils.clamp(-18, 18, self.getVelocity() / -90);
      gsap.fromTo(tag, { rotation: tilt }, { rotation: 0, duration: 1.2, ease: 'elastic.out(1, 0.38)', overwrite: true });
    },
  });

  // Lazy captures change no layout (their size is reserved), but refresh once they arrive anyway.
  const images = Array.from(root.querySelectorAll('img'));
  const refresh = () => ScrollTrigger.refresh();
  images.forEach((image) => image.addEventListener('load', refresh, { once: true }));

  return () => {
    images.forEach((image) => image.removeEventListener('load', refresh));
    trigger.kill(true);
    gsap.killTweensOf(tag);
    gsap.set(tag, { clearProps: 'transform' });
    stages.forEach((stage, i) => stage.toggleAttribute('data-active', i === 0));
    delete root.dataset.journey;
  };
};

/** Enhancement only: without it the section stays a plain ordered list. */
export const useJourney = (scope: RefObject<HTMLElement | null>) => {
  useGSAP(
    () => {
      const root = scope.current;
      if (!root || typeof window.matchMedia !== 'function') return;
      const media = gsap.matchMedia();
      media.add(PINNED_QUERY, () => {
        let disposed = false;
        let teardown: (() => void) | undefined;
        // Loaded here so people who open the app never download it.
        void import('gsap/ScrollTrigger').then(({ ScrollTrigger }) => {
          if (disposed) return;
          gsap.registerPlugin(ScrollTrigger);
          teardown = pinJourney(root, ScrollTrigger);
        });
        return () => {
          disposed = true;
          teardown?.();
        };
      });
      return () => media.revert();
    },
    { scope },
  );
};
