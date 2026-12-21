import { Shot } from '../public-site/Shot';
import { h2Class, lead } from '../public-site/styles';
import type { ModuleSection } from './funcionesContent';

interface Props {
  module: ModuleSection;
  /** Puts the captures before the text on wide screens, or the intro beside the list when there is none. */
  flip: boolean;
}

export const ModuleBlock = ({ module, flip }: Props) => {
  const { id, title, intro, points, pro, captures } = module;
  const phone = captures?.every((capture) => capture.kind === 'mobile');

  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={`module ${captures ? (phone ? 'module-phone' : 'module-shots') : 'module-text'}${flip ? ' module-flip' : ''}`}
    >
      <div className="module-head">
        <h2 id={`${id}-title`} className={h2Class}>{title}</h2>
        {pro ? <p className="m-0 mt-2 text-[15px] font-bold text-primary">Incluido en PRO</p> : null}
        <p className={`${lead} mt-3`}>{intro}</p>
      </div>
      <ul className="module-points">
        {points.map((point) => <li key={point}>{point}</li>)}
      </ul>
      {captures ? (
        <div className="module-media">
          {captures.map((capture) => (
            <Shot key={capture.name} capture={capture} sizes="(min-width: 1024px) 820px, 100vw" />
          ))}
        </div>
      ) : null}
    </section>
  );
};
