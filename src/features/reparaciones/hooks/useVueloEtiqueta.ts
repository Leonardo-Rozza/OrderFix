import { useCallback, useEffect, useRef } from 'react';
import gsap from 'gsap';
import { faseDe, getEstadoMeta } from '../../../config/estados';
import type { EstadoReparacion } from '../types';

const TAG = { width: 24, height: 34 }; // same size as the tags of the workshop rail on Inicio
const FLIGHT = 0.7; // seconds
const LANDING = 0.62; // when the tag reaches the number of the stage

const motionAllowed = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const onScreen = (rect: DOMRect | undefined): rect is DOMRect =>
  rect !== undefined &&
  rect.width > 0 &&
  rect.height > 0 &&
  rect.left >= 0 &&
  rect.top >= 0 &&
  rect.right <= window.innerWidth &&
  rect.bottom <= window.innerHeight;

const bump = (number: Element) =>
  gsap.fromTo(
    number,
    { scale: 1, transformOrigin: '0% 50%' },
    { scale: 1.3, duration: 0.14, ease: 'power2.out', yoyo: true, repeat: 1, clearProps: 'transform,transformOrigin' },
  );

/** A repair tag with its hole, as hung in the rail of Inicio. Built by hand: it lives outside React. */
const buildTag = (color: string) => {
  const tag = document.createElement('div');
  tag.setAttribute('aria-hidden', 'true');
  tag.dataset.vueloEtiqueta = '';
  Object.assign(tag.style, {
    position: 'fixed',
    zIndex: '100',
    pointerEvents: 'none',
    width: `${TAG.width}px`,
    height: `${TAG.height}px`,
    borderRadius: '7px 7px 3px 3px',
    background: color,
    opacity: '0',
  });
  const hole = document.createElement('div');
  Object.assign(hole.style, {
    position: 'absolute',
    top: '5px',
    left: '50%',
    width: '6px',
    height: '6px',
    marginLeft: '-3px',
    borderRadius: '50%',
    background: 'var(--bg)',
  });
  tag.appendChild(hole);
  return tag;
};

/**
 * The wow detail of the board: when a repair changes stage, a tag in the colour of its new state
 * flies from its card to that stage in the strip, which gives one small bump when it lands.
 * Only transforms and opacity; with reduced motion, without matchMedia, or when card or stage are
 * not on screen, nothing happens. It never waits for or blocks anything: the state change, the
 * notice and the refetch go on their own.
 *
 * `preparar` is called when the change is requested (the card is still there, and its rect is read
 * now); the function it returns is called once the change succeeded.
 */
export const useVueloEtiqueta = () => {
  const cleanups = useRef(new Set<() => void>());

  // If the board closes mid-flight the tag must not stay on the page.
  useEffect(() => {
    const pending = cleanups.current;
    return () => {
      pending.forEach((cleanup) => cleanup());
      pending.clear();
    };
  }, []);

  return useCallback((reparacionId: number, desde: EstadoReparacion, hacia: EstadoReparacion): (() => void) => {
    if (!motionAllowed()) return () => undefined;
    const origen = document.querySelector(`[data-vuelo-origen="${reparacionId}"]`)?.getBoundingClientRect();
    const faseHacia = faseDe(hacia);
    if (!faseHacia) return () => undefined;
    const mismaFase = faseDe(desde)?.key === faseHacia.key;

    return () => {
      // After a frame or two, so the notice that opens above the strip has already moved it.
      let frame1 = 0;
      let frame2 = 0;
      let animation: gsap.core.Timeline | undefined;
      let tag: HTMLElement | undefined;
      const end = () => {
        window.cancelAnimationFrame(frame1);
        window.cancelAnimationFrame(frame2);
        animation?.kill();
        tag?.remove();
        cleanups.current.delete(end);
      };
      cleanups.current.add(end);
      frame1 = window.requestAnimationFrame(() => {
        frame2 = window.requestAnimationFrame(() => {
          const numero = document.querySelector(`[data-fase="${faseHacia.key}"] [data-fase-numero]`);
          if (!numero || !motionAllowed()) return end();
          if (mismaFase) {
            animation = gsap.timeline({ onComplete: end }).add(bump(numero));
            return;
          }
          const destino = numero.getBoundingClientRect();
          if (!onScreen(origen) || !onScreen(destino)) return end();

          const startX = origen.left + origen.width / 2;
          const startY = origen.top + origen.height / 2;
          const dx = destino.left + Math.min(destino.width, 28) / 2 - startX;
          const dy = destino.top + destino.height / 2 - startY;
          tag = buildTag(getEstadoMeta(hacia).cssVar);
          tag.style.left = `${startX - TAG.width / 2}px`;
          tag.style.top = `${startY - TAG.height / 2}px`;
          document.body.appendChild(tag);

          // x and y with their own curves: the tag rises first and then drops on the number.
          const lift = Math.min(0, dy) - 36;
          animation = gsap.timeline({ onComplete: end })
            .fromTo(tag, { scale: 0.6, rotation: -14 }, { scale: 1, duration: 0.14, ease: 'power1.out' }, 0)
            .to(tag, { opacity: 1, duration: 0.1 }, 0)
            .to(tag, { x: dx, duration: FLIGHT, ease: 'power1.inOut' }, 0)
            .to(tag, { y: lift, duration: 0.3, ease: 'power2.out' }, 0)
            .to(tag, { y: dy, duration: FLIGHT - 0.3, ease: 'power2.in' }, 0.3)
            .to(tag, { rotation: 16, duration: FLIGHT, ease: 'power1.inOut' }, 0)
            .to(tag, { opacity: 0, scale: 0.55, duration: 0.2, ease: 'power1.in' }, FLIGHT - 0.2)
            .add(() => { bump(numero); }, LANDING);
        });
      });
    };
  }, []);
};
