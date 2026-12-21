import { useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { LIMITE_REPARACIONES_FREE } from '../../config/planReglas';
import { motionAllowed } from '../public-site/motion';

gsap.registerPlugin(useGSAP);

const COLORS = ['--st-ingresado', '--st-diagnostico', '--st-presupuestado', '--st-proceso', '--st-completado'];
const SLOTS = Array.from({ length: LIMITE_REPARACIONES_FREE }, (_, i) => `var(${COLORS[Math.floor(i / 5) % COLORS.length]})`);

const overflowText = (extra: number) =>
  `+${extra} ${extra === 1 ? 'que no entra' : 'que no entran'} en el plan gratis`;

/** The free plan's month as a rail: one hook per repair, and a pile for the ones past the limit. */
export const UsageRail = ({ devices }: { devices: number }) => {
  const scope = useRef<HTMLDivElement>(null);
  const hung = Math.min(devices, LIMITE_REPARACIONES_FREE);
  const previous = useRef(hung);
  const extra = devices - hung;

  useGSAP(
    () => {
      const before = previous.current;
      previous.current = hung;
      const root = scope.current;
      if (!root || before === hung || !motionAllowed()) return;
      const tags = Array.from(root.querySelectorAll('[data-slot] > span')).slice(Math.min(before, hung), Math.max(before, hung));
      if (hung > before) {
        gsap.fromTo(tags, { y: -26, rotation: 18 }, { y: 0, rotation: 0, duration: 0.9, ease: 'elastic.out(1, 0.4)', overwrite: true, clearProps: 'transform' });
      } else {
        gsap.fromTo(tags, { y: 0, autoAlpha: 1 }, { y: 26, autoAlpha: 0, duration: 0.3, ease: 'power2.in', overwrite: true, clearProps: 'all' });
      }
    },
    { scope, dependencies: [hung] },
  );

  return (
    <div ref={scope}>
      <div aria-hidden="true" className="usage-rail">
        {SLOTS.map((color, i) => (
          <span key={i} data-slot="" data-on={i < hung ? '' : undefined} className="usage-slot">
            <span className="rail-tag" style={{ background: color }} />
          </span>
        ))}
      </div>
      <p className="usage-overflow">{extra > 0 ? overflowText(extra) : ''}</p>
    </div>
  );
};
