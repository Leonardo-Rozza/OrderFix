import { useRef } from 'react';
import { Link } from 'react-router';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { motionAllowed } from '../public-site/motion';
import { ctaGhost, ctaPrimary } from '../public-site/styles';
import { PLAN_SUMMARIES, type PlanKey } from './pricingContent';

gsap.registerPlugin(useGSAP);

/** The two plans; the one that fits the chosen volume is marked in words and lifted. */
export const PlanPanels = ({ recommended }: { recommended: PlanKey }) => {
  const scope = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = scope.current;
      if (!root || !motionAllowed()) return;
      root.querySelectorAll<HTMLElement>('[data-plan]').forEach((panel) => {
        const fits = panel.dataset.plan === recommended;
        gsap.to(panel, { y: fits ? -14 : 0, scale: fits ? 1.02 : 0.98, duration: 0.6, ease: 'back.out(2.4)' });
      });
    },
    { scope, dependencies: [recommended] },
  );

  return (
    <div ref={scope} className="grid content-start gap-8 pt-4 sm:gap-4 sm:grid-cols-2">
      {PLAN_SUMMARIES.map((plan) => {
        const fits = plan.key === recommended;
        return (
          <article
            key={plan.key}
            aria-labelledby={`plan-${plan.key}`}
            data-plan={plan.key}
            data-recommended={fits ? '' : undefined}
            className={`flex flex-col items-start gap-3 rounded-2xl border-2 bg-surface p-5 ${fits ? 'border-primary' : 'border-border-strong'}`}
          >
            <p className="m-0 min-h-6 text-[15px] font-bold text-primary">{fits ? 'Te conviene' : ''}</p>
            <h2 id={`plan-${plan.key}`} className="auth-display m-0 text-[32px] uppercase">{plan.name}</h2>
            <p className="m-0 flex flex-wrap items-baseline gap-x-2">
              <span className="auth-display whitespace-nowrap text-[40px] leading-none tabular-nums">{plan.price}</span>
              {plan.period ? <span className="text-[16px] font-semibold">{` ${plan.period}`}</span> : null}
            </p>
            <p className="m-0 text-[15px] font-semibold leading-relaxed">{plan.detail}</p>
            <p className="m-0 mb-3 max-w-[46ch] leading-relaxed text-text-2">{plan.text}</p>
            <Link to="/register" className={`${fits ? ctaPrimary : ctaGhost} mt-auto w-full whitespace-nowrap px-3!`}>
              {plan.key === 'free' ? 'Empezar gratis' : 'Probar PRO 14 días'}
            </Link>
          </article>
        );
      })}
    </div>
  );
};
