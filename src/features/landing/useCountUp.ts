import type { RefObject } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { motionAllowed } from '../public-site/motion';

gsap.registerPlugin(useGSAP);

const write = (figure: HTMLElement, value: number) => {
  const decimals = Number(figure.dataset.decimals ?? 0);
  const number = value.toLocaleString('es-AR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  figure.textContent = `${figure.dataset.prefix ?? ''}${number}${figure.dataset.suffix ?? ''}`;
};

/** Counts the `[data-count]` figures up once, when they enter view. The markup holds the final values. */
export const useCountUp = (scope: RefObject<HTMLElement | null>) => {
  useGSAP(
    () => {
      const root = scope.current;
      if (!root || !motionAllowed() || typeof IntersectionObserver === 'undefined') return;
      const figures = Array.from(root.querySelectorAll<HTMLElement>('[data-count]'));
      const tweens: gsap.core.Tween[] = [];

      const observer = new IntersectionObserver(
        (entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return;
          observer.disconnect();
          figures.forEach((figure) => {
            const state = { value: 0 };
            tweens.push(gsap.to(state, {
              value: Number(figure.dataset.count),
              duration: 1.4,
              ease: 'power2.out',
              onUpdate: () => write(figure, state.value),
            }));
          });
        },
        { threshold: 0.4 },
      );
      observer.observe(root);

      return () => {
        observer.disconnect();
        tweens.forEach((tween) => tween.kill());
        figures.forEach((figure) => write(figure, Number(figure.dataset.count)));
      };
    },
    { scope },
  );
};
