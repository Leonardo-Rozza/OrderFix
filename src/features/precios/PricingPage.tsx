import { useState } from 'react';
import { PUBLIC_PAGES } from '../../landing/pageMeta';
import { FIN_DE_PRUEBA } from '../../utils/planStatus';
import { ClosingCta } from '../public-site/ClosingCta';
import { Faq } from '../public-site/Faq';
import { PublicPage } from '../public-site/PublicPage';
import { body, container, h1Class, h2Class, lead } from '../public-site/styles';
import { PlanPanels } from './PlanPanels';
import { PlanTable } from './PlanTable';
import {
  ANNOUNCEMENTS,
  BILLING_QUESTIONS,
  DEFAULT_DEVICES,
  MAX_DEVICES,
  MIN_DEVICES,
  PRICE_NOTE,
  recommendedPlan,
} from './pricingContent';
import { UsageRail } from './UsageRail';
import './pricing.css';

export const PricingPage = () => {
  const [devices, setDevices] = useState(DEFAULT_DEVICES);
  const plan = recommendedPlan(devices);

  return (
    <PublicPage title={PUBLIC_PAGES.precios.title}>
      <div className={`${container} pb-12 pt-8 sm:pt-12`}>
        <h1 className={`${h1Class} max-w-[18ch]`}>Empezá gratis. Pasate a PRO cuando el taller crezca.</h1>
        <p className={`${lead} mt-5`}>Probás todo durante 14 días, sin tarjeta. {PRICE_NOTE}</p>

        <div className="mt-12">
          <label htmlFor="equipos" className="block text-[20px] font-bold">¿Cuántos equipos recibís por mes?</label>
          {/* Not a live region: only the change of plan is announced, below. */}
          <output htmlFor="equipos" aria-live="off" className="auth-display mt-2 block text-[64px] leading-none tabular-nums">
            {devices}
          </output>
          <input
            id="equipos"
            type="range"
            min={MIN_DEVICES}
            max={MAX_DEVICES}
            value={devices}
            aria-valuetext={`${devices} equipos por mes`}
            onChange={(event) => setDevices(Number(event.target.value))}
            className="usage-range"
          />
          <UsageRail devices={devices} />
        </div>
        <p data-testid="plan-announcement" aria-live="polite" className="sr-only">{ANNOUNCEMENTS[plan]}</p>

        <PlanPanels recommended={plan} />
        <p className={`${body} mt-5`}>Si sumás empleados, llevás stock o registrás cobros, necesitás PRO aunque recibas pocos equipos.</p>
      </div>

      <section aria-labelledby="comparacion-title" className={`${container} py-12`}>
        <h2 id="comparacion-title" className={h2Class}>Qué incluye cada plan</h2>
        <PlanTable />
      </section>

      <section aria-labelledby="prueba-title" className="border-y border-border bg-surface">
        <div className={`${container} grid gap-6 py-12 lg:grid-cols-[1fr_1.7fr]`}>
          <h2 id="prueba-title" className={h2Class}>La prueba de 14 días</h2>
          <div className="flex flex-col gap-3">
            <p className={lead}>Cuando creás la cuenta tenés PRO durante 14 días, sin cargar ninguna tarjeta.</p>
            <p className={body}>{FIN_DE_PRUEBA}</p>
          </div>
        </div>
      </section>

      <Faq title="Sobre el pago" questions={BILLING_QUESTIONS} />
      <ClosingCta />
    </PublicPage>
  );
};
