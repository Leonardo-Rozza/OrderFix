import { useRef, type CSSProperties } from 'react';
import { Shot } from '../public-site/Shot';
import { container, h2Class, lead, section } from '../public-site/styles';
import { STAGES } from './journeyContent';
import { useJourney } from './useJourney';

/** One repair through the five stages of the rail. A plain list unless the screen allows the pin. */
export const Journey = () => {
  const scope = useRef<HTMLElement>(null);
  useJourney(scope);

  return (
    <section ref={scope} aria-labelledby="recorrido-title" className="journey">
      <div data-journey-pin="" className={`${container} journey-pin ${section}`}>
        <h2 id="recorrido-title" className={h2Class}>El recorrido de un equipo</h2>
        <p className={`${lead} mt-3`}>Lo que hacés en el taller y lo que ve tu cliente en cada paso.</p>

        <div aria-hidden="true" data-journey-track="" className="journey-track">
          <div data-journey-tag="" className="journey-tag" style={{ '--color': STAGES[0].color } as CSSProperties}>
            <strong>Samsung Galaxy A54</strong>
            <span>Pantalla rota</span>
          </div>
        </div>

        <ol className="journey-stages">
          {STAGES.map((stage, index) => (
            <li
              key={stage.title}
              data-journey-stage=""
              data-active={index === 0 ? '' : undefined}
              className="journey-stage"
              style={{ '--color': stage.color } as CSSProperties}
            >
              <h3>{stage.title}</h3>
              <p>{stage.text}</p>
              <div className="journey-media">
                <figure className="journey-shop">
                  <figcaption>Tu taller</figcaption>
                  <Shot capture={stage.shop} sizes="(min-width: 1024px) 640px, 100vw" />
                </figure>
                <figure className="journey-client">
                  <figcaption>Tu cliente</figcaption>
                  <Shot capture={stage.client} />
                </figure>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
};
