import { useRef } from 'react';
import { CAPTURES } from '../public-site/captures';
import { Shot } from '../public-site/Shot';
import { body, container, h2Class, lead, section } from '../public-site/styles';
import { useCountUp } from './useCountUp';

/* November of the example shop, as shown in the capture. No amounts: the release guard only lets the price of PRO through. */
const FIGURES = [
  { value: 11, decimals: 0, prefix: '', suffix: '', shown: '11', label: 'trabajos entregados en noviembre' },
  { value: 27.7, decimals: 1, prefix: '+', suffix: ' %', shown: '+27,7 %', label: 'trabajado contra octubre, ya descontada la inflación' },
  { value: 29.6, decimals: 1, prefix: '+', suffix: ' %', shown: '+29,6 %', label: 'de ganancia contra octubre, ya descontada la inflación' },
];

const MORE = [
  {
    title: 'Lo que entró y lo que salió',
    text: 'Tus cobros por medio de pago junto con los gastos que registraste, y la diferencia del período.',
    capture: CAPTURES.cobros,
  },
  {
    title: 'Lo que más se vende',
    text: 'Qué productos salen, qué días vendés más y una recomendación de compra estimada con tus propios datos. El resumen se manda por WhatsApp.',
    capture: CAPTURES.productos,
  },
];

export const Numbers = () => {
  const summary = useRef<HTMLDListElement>(null);
  useCountUp(summary);

  return (
    <section aria-labelledby="numeros-title" className={`${container} ${section}`}>
      <h2 id="numeros-title" className={h2Class}>Cuánto te quedó</h2>
      <p className={`${lead} mt-3`}>
        Lo que trabajaste, lo que costaron los repuestos, lo que ganaste y si le ganaste a la inflación, con el dato del Banco Central.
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
          <p className={`${body} mt-2`}>La ganancia no resta gastos fijos como alquiler o sueldos.</p>
        </div>
        <Shot capture={CAPTURES.ganancias} sizes="(min-width: 1024px) 720px, 100vw" />
      </div>
      <div className="mt-12 grid gap-10 md:grid-cols-2">
        {MORE.map(({ title, text, capture }) => (
          <div key={title} className="flex min-w-0 flex-col">
            <h3 className="m-0 text-[24px] font-bold">{title}</h3>
            <p className={`${body} mb-6 mt-2`}>{text}</p>
            <div className="mt-auto"><Shot capture={capture} sizes="(min-width: 768px) 510px, 100vw" /></div>
          </div>
        ))}
      </div>
      <p className={`${body} mt-6`}>Registrar cobros, ventas y salidas es parte de PRO.</p>
    </section>
  );
};
