import { useState } from 'react';
import { PUBLIC_PAGES } from '../../landing/pageMeta';
import { OFERTA_FUNDADOR_VIGENTE } from '../../config/precioPublico';
import { FIN_DE_PRUEBA } from '../../utils/planStatus';
import { ClosingCta } from '../public-site/ClosingCta';
import { Faq } from '../public-site/Faq';
import { PublicPage } from '../public-site/PublicPage';
import { body, container, h1Class, h2Class, lead, section } from '../public-site/styles';
import { FounderOffer } from './FounderOffer';
import { PlanPanels } from './PlanPanels';
import { PlanTable } from './PlanTable';
import {
  ANNOUNCEMENTS,
  BILLING_QUESTIONS,
  DEFAULT_DEVICES,
  MAX_DEVICES,
  MIN_DEVICES,
  recommendedPlan,
} from './pricingContent';
import { UsageRail } from './UsageRail';
import './pricing.css';

export const PricingPage = () => {
  const [devices, setDevices] = useState(DEFAULT_DEVICES);
  const plan = recommendedPlan(devices);

  return (
    <PublicPage title={PUBLIC_PAGES.precios.title}>
      <div className={`${container} pb-10 pt-6 sm:pt-8`}>
        <h1 className={`${h1Class} text-balance lg:text-[56px]`}>Empezá gratis. Pasate a PRO cuando el taller crezca.</h1>
        <p className={`${lead} mt-3 lg:max-w-none`}>Probás todo durante 14 días, sin tarjeta. Después elegís con qué plan seguir.</p>

        {/* Question and answer side by side, so moving the slider shows its effect on one screen. */}
        <div data-testid="chooser" className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-10">
          <div className="min-w-0">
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
            <p data-testid="plan-announcement" aria-live="polite" className="m-0 mt-3 text-[17px] font-semibold">{ANNOUNCEMENTS[plan]}</p>
          </div>

          <PlanPanels recommended={plan} />
        </div>
        <p className={`${body} mt-6`}>Si sumás empleados, llevás stock o registrás cobros, necesitás PRO aunque recibas pocos equipos.</p>
      </div>

      {OFERTA_FUNDADOR_VIGENTE ? <FounderOffer /> : null}

      <section aria-labelledby="comparacion-title" className={`${container} ${section}`}>
        <h2 id="comparacion-title" className={h2Class}>Qué incluye cada plan</h2>
        <PlanTable />
      </section>

      <section aria-labelledby="prueba-title" className="border-y border-border bg-surface">
        <div className={`${container} grid gap-6 ${section} lg:grid-cols-[1fr_1.7fr]`}>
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
