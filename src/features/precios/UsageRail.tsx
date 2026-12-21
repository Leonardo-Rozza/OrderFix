import { useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { LIMITE_REPARACIONES_FREE } from '../../config/planReglas';
import { motionAllowed } from '../public-site/motion';

gsap.registerPlugin(useGSAP);

const SLOTS = Array.from({ length: LIMITE_REPARACIONES_FREE }, (_, i) => i);

const overflowText = (extra: number) =>
  `+${extra} ${extra === 1 ? 'que no entra' : 'que no entran'} en el plan gratis`;

/** The free plan's month as a rail: one outlined tag per repair, filled when used, and a pile past the limit. */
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
      // Filling drops the tag in; emptying only nudges it, so its outline stays in place.
      const from = hung > before ? { y: -26, rotation: 18 } : { y: 10, rotation: -10 };
      gsap.fromTo(tags, from, { y: 0, rotation: 0, duration: 0.9, ease: 'elastic.out(1, 0.4)', overwrite: true, clearProps: 'transform' });
    },
    { scope, dependencies: [hung] },
  );

  return (
    <div ref={scope}>
      <div aria-hidden="true" className="usage-rail">
        {SLOTS.map((i) => (
          <span key={i} data-slot="" data-on={i < hung ? '' : undefined} className="usage-slot">
            <span className="rail-tag" />
          </span>
        ))}
      </div>
      <div className="usage-overflow">
        <span aria-hidden="true" className="usage-pile">
          {Array.from({ length: extra }, (_, i) => <span key={i} data-extra-tag="" />)}
        </span>
        <p>{extra > 0 ? overflowText(extra) : ''}</p>
      </div>
    </div>
  );
};
