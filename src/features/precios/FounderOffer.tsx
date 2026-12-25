import { AVISO_CONTRATACION, CONTRATACION_ABIERTA } from '../../config/precioPublico';
import { container, h2Class, section } from '../public-site/styles';
import { FOUNDER_TERMS } from './pricingContent';

/** The whole deal before signing up: who gets it, how much, what comes after and what happens on leaving. */
export const FounderOffer = () => (
  <section aria-labelledby="fundador-title" className="border-y border-border bg-surface">
    <div className={`${container} grid gap-6 ${section} lg:grid-cols-[1fr_1.7fr]`}>
      <h2 id="fundador-title" className={h2Class}>Precio de fundador</h2>
      <div>
        <dl className="m-0 border-b border-border-strong">
          {FOUNDER_TERMS.map(([term, text]) => (
            <div key={term} className="grid gap-1 border-t border-border-strong py-4 sm:grid-cols-[150px_minmax(0,1fr)] sm:gap-4">
              <dt className="text-[17px] font-bold">{term}</dt>
              <dd className="m-0 max-w-[58ch] text-[17px] leading-relaxed text-text-2">{text}</dd>
            </div>
          ))}
        </dl>
        {CONTRATACION_ABIERTA ? null : <p className="m-0 mt-5 max-w-[62ch] font-semibold">{AVISO_CONTRATACION}</p>}
      </div>
    </div>
  </section>
);
