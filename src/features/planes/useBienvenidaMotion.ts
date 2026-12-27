import { useRef, type RefObject } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP);

const ATERRIZA = 0.45; // segundos: la corona toca su lugar y saltan las etiquetas
const LUCES = 1.05; // empiezan a encenderse las funciones

const motionAllowed = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Una sola secuencia: cae la corona, saltan etiquetas de reparación y las funciones se encienden de a una.
 * Todo parte DESDE un estado oculto, así que sin animación el marcado ya es el resultado final. Los enlaces
 * se pueden tocar desde el primer momento.
 */
export const useBienvenidaMotion = (): RefObject<HTMLElement | null> => {
  const scope = useRef<HTMLElement | null>(null);

  useGSAP(
    () => {
      const root = scope.current;
      if (!root || !motionAllowed()) return;
      const todos = (selector: string) => Array.from(root.querySelectorAll(selector));
      const etiquetas = todos('[data-etiqueta]');
      const corona = todos('[data-corona]');

      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
      tl.from(corona, { y: -90, rotate: -16, opacity: 0, duration: ATERRIZA, ease: 'power2.in', clearProps: 'all' }, 0);
      // El rebote va en el dibujo y la caída en su caja: en el mismo elemento se pisan las transformaciones.
      tl.fromTo(todos('[data-corona] > svg'), { scaleY: 0.78, scaleX: 1.14, transformOrigin: '50% 100%' },
        { scaleY: 1, scaleX: 1, immediateRender: false, duration: 0.7, ease: 'elastic.out(1, 0.45)', clearProps: 'all' }, ATERRIZA);

      etiquetas.forEach((etiqueta, i) => {
        // Abanico fijo hacia arriba: siempre igual, sin depender del azar.
        const angulo = Math.PI * (1.08 + (0.84 * i) / Math.max(1, etiquetas.length - 1));
        const alcance = 120 + ((i * 53) % 90);
        const x = Math.cos(angulo) * alcance * 1.5;
        const y = Math.sin(angulo) * alcance;
        const giro = (i % 2 ? 1 : -1) * (120 + ((i * 37) % 160));
        tl.set(etiqueta, { opacity: 1 }, ATERRIZA);
        tl.fromTo(etiqueta, { x: 0, y: 0, rotate: 0, scale: 0.4 },
          { x: x * 0.8, y, rotate: giro * 0.6, scale: 1, duration: 0.55, ease: 'power3.out' }, ATERRIZA);
        tl.to(etiqueta, { x, y: y + 190, rotate: giro, opacity: 0, duration: 0.95, ease: 'power1.in', clearProps: 'all' }, ATERRIZA + 0.5);
      });

      tl.from(todos('[data-titular]'), { y: 14, opacity: 0, duration: 0.5, stagger: 0.08, clearProps: 'all' }, ATERRIZA + 0.1);
      tl.from(todos('[data-funcion]'), { opacity: 0.35, duration: 0.3, stagger: 0.16, clearProps: 'opacity' }, LUCES);
      tl.from(todos('[data-luz]'), { opacity: 0, scale: 0.6, duration: 0.45, ease: 'back.out(2.2)', stagger: 0.16, clearProps: 'all' }, LUCES);
    },
    { scope },
  );

  return scope;
};
