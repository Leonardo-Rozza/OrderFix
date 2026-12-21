import { useRef } from 'react';
import { CAPTURES } from '../public-site/captures';
import { Shot } from '../public-site/Shot';
import { body, container, h2Class, lead, section } from '../public-site/styles';
import { useCountUp } from './useCountUp';

/* November of the example shop, as shown in the capture. No amounts: the release guard forbids them in the build. */
const FIGURES = [
  { value: 11, decimals: 0, prefix: '', suffix: '', shown: '11', label: 'trabajos entregados en noviembre' },
  { value: 7.3, decimals: 1, prefix: '+', suffix: ' %', shown: '+7,3 %', label: 'trabajado contra octubre, ya descontada la inflación' },
  { value: 11.9, decimals: 1, prefix: '+', suffix: ' %', shown: '+11,9 %', label: 'de ganancia contra octubre, ya descontada la inflación' },
];

export const Numbers = () => {
  const summary = useRef<HTMLDListElement>(null);
  useCountUp(summary);

  return (
    <section aria-labelledby="numeros-title" className={`${container} ${section}`}>
      <h2 id="numeros-title" className={h2Class}>Cuánto te quedó</h2>
      <p className={`${lead} mt-3`}>
        Lo que cobraste, lo que costaron los repuestos, lo que ganaste y si le ganaste a la inflación, con el dato del Banco Central.
      </p>
      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)] lg:items-start">
        <div>
          <dl ref={summary} className="m-0 flex flex-col gap-6">
            {FIGURES.map((figure) => (
              <div key={figure.label} className="flex flex-col border-t border-border-strong pt-3">
                <dt className="order-last text-[15px] text-text-2">{figure.label}</dt>
                <dd
                  data-count={figure.value}
                  data-decimals={figure.decimals}
                  data-prefix={figure.prefix}
                  data-suffix={figure.suffix}
                  className="auth-display m-0 text-[48px] leading-none tabular-nums"
                >
                  {figure.shown}
                </dd>
              </div>
            ))}
          </dl>
          <p className={`${body} mt-6`}>Datos de un taller de ejemplo.</p>
          <p className={`${body} mt-2`}>No se restan gastos fijos como alquiler o sueldos.</p>
        </div>
        <Shot capture={CAPTURES.ganancias} sizes="(min-width: 1024px) 720px, 100vw" />
      </div>
    </section>
  );
};
