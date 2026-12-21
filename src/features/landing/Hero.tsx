import { useRef } from 'react';
import { Link } from 'react-router';
import { CAPTURES } from '../public-site/captures';
import { TagRail } from '../public-site/TagRail';
import { useTagDrop } from '../public-site/useTagDrop';
import { container, ctaGhost, ctaPrimary, h1Class, lead } from '../public-site/styles';
import { HEADLINE, SUBHEAD, TRIAL_NOTE } from './landingContent';

export const Hero = () => {
  const scope = useRef<HTMLDivElement>(null);
  useTagDrop(scope);

  return (
    <div ref={scope} className={`${container} pb-16 pt-8 sm:pt-12`}>
      <h1 className={`${h1Class} max-w-[17ch]`}>{HEADLINE}</h1>
      <p className={`${lead} mt-5`}>{SUBHEAD}</p>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <Link to="/register" className={ctaPrimary}>Probar gratis</Link>
        <Link to="/login" className={ctaGhost}>Ya tengo cuenta</Link>
        <p className="m-0 text-[15px] text-text-2 sm:ml-3">{TRIAL_NOTE}</p>
      </div>
      <div className="mt-10">
        <TagRail />
        {/* The only eager image: it is the largest thing above the fold. */}
        <picture className="shot shot-desktop hero-shot">
          <source
            media="(min-width: 640px)"
            srcSet="/landing/inicio-960.webp 960w, /landing/inicio-1600.webp 1600w"
            sizes="(min-width: 1120px) 1056px, 100vw"
            width={1600}
            height={941}
          />
          <img src="/landing/m-inicio.webp" width={780} height={1600} alt={CAPTURES.inicio.alt} fetchPriority="high" />
        </picture>
      </div>
    </div>
  );
};
