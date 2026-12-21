import { useRef } from 'react';
import { Link } from 'react-router';
import { CAPTURES } from '../public-site/captures';
import { Shot } from '../public-site/Shot';
import { TagRail } from '../public-site/TagRail';
import { useTagDrop } from '../public-site/useTagDrop';
import { container, ctaGhost, ctaPrimary, h1Class, lead } from '../public-site/styles';
import { HEADLINE, SUBHEAD, TRIAL_NOTE } from './landingContent';

export const Hero = () => {
  const scope = useRef<HTMLDivElement>(null);
  useTagDrop(scope);

  return (
    <div ref={scope} className={`${container} pb-8 pt-6 sm:pt-8`}>
      <h1 className={`${h1Class} text-balance lg:text-[clamp(52px,5vw,64px)]`}>{HEADLINE}</h1>
      <p className={`${lead} mt-4`}>{SUBHEAD}</p>
      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <Link to="/register" className={ctaPrimary}>Probar gratis</Link>
        <Link to="/login" className={ctaGhost}>Ya tengo cuenta</Link>
        <p className="m-0 text-[15px] text-text-2 sm:ml-3">{TRIAL_NOTE}</p>
      </div>
      <div className="mt-6">
        <TagRail />
        {/* The only eager image: it is the largest thing above the fold. */}
        <Shot capture={CAPTURES.inicio} eager className="hero-shot" />
      </div>
    </div>
  );
};
