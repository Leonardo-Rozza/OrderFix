import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { AuthMark } from '../../components/auth/AuthMark';
import { useAuthPageChrome } from '../../components/auth/useAuthPageChrome';
import { usePageTitle } from '../../hooks/usePageTitle';
import { RepairOrderMock } from './RepairOrderMock';
import { useLandingEntrance } from './useLandingEntrance';
import {
  FAQS,
  FEATURES,
  HEADLINE,
  PLAN_FREE,
  PLAN_PRO,
  STEPS,
  SUBHEAD,
  TRIAL_NOTE,
  TRIAL_TEXT,
  type Plan,
} from './landingContent';
import '../../components/auth/auth.css';
import './landing.css';

const TITLE = 'OrdenFix — Gestión de taller de reparaciones';

const btnBase =
  'inline-flex min-h-[52px] items-center justify-center rounded-xl px-6 text-base font-bold tracking-[0.02em] transition focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]';
const ctaPrimary = `${btnBase} bg-primary text-primary-fg hover:bg-primary-hover hover:text-primary-fg`;
const ctaGhost = `${btnBase} border border-border-strong text-text hover:border-primary hover:text-text`;
const card = 'rounded-2xl border border-border bg-surface p-6';
const eyebrow = 'auth-mono mb-3 block text-xs uppercase tracking-[0.12em] text-primary';
const h2Class = 'auth-display auth-display-tight m-0 text-[clamp(32px,6vw,52px)] uppercase leading-[0.95]';
const section = 'mx-auto w-full max-w-[1120px] px-5 py-14 sm:px-8 sm:py-20';

const Section = ({ id, title, eyebrowText, children }: { id: string; title: string; eyebrowText: string; children: ReactNode }) => (
  <section id={id} aria-labelledby={`${id}-title`} className={section}>
    <span className={eyebrow}>{eyebrowText}</span>
    <h2 id={`${id}-title`} className={h2Class}>{title}</h2>
    {children}
  </section>
);

const ProBadge = () => (
  <span className="auth-mono rounded-md border border-primary px-2 py-0.5 text-[11px] uppercase tracking-[0.1em] text-primary">PRO</span>
);

const Check = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-0.5 shrink-0 text-primary">
    <path d="M20 6 9 17l-5-5" />
  </svg>
);

const PlanCard = ({ plan, children }: { plan: Plan; children?: ReactNode }) => (
  <div className={`${card} flex flex-col`}>
    <h3 className="auth-display m-0 text-[26px] uppercase tracking-[0.04em]">{plan.name}</h3>
    <p className="auth-mono mb-5 mt-2 text-sm uppercase tracking-[0.08em] text-primary">{plan.price}</p>
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      {plan.items.map((item) => (
        <li key={item} className="flex gap-2.5 text-[15px] leading-snug text-text-2">
          <Check />
          <span>{item}</span>
        </li>
      ))}
    </ul>
    {children}
  </div>
);

/** Public landing at `/`. Prerendered at build time, so it must stay renderable without a browser. */
export const LandingPage = () => {
  usePageTitle(TITLE, { brand: false });
  useAuthPageChrome();
  const scope = useLandingEntrance();
  const year = new Date().getFullYear();

  return (
    <div ref={scope} className="auth-a landing-a relative">
      <a href="#contenido" className="landing-skip">Saltar al contenido</a>

      <header className="mx-auto flex w-full max-w-[1120px] items-center justify-between gap-3 px-5 py-5 sm:px-8">
        <AuthMark />
        <nav aria-label="Acceso" className="flex items-center gap-2 sm:gap-3">
          <Link to="/login" className="inline-flex min-h-11 items-center rounded-xl px-3 whitespace-nowrap text-[15px] font-semibold text-text hover:text-primary sm:px-4">Entrar</Link>
          <Link to="/register" className="inline-flex min-h-11 items-center whitespace-nowrap rounded-xl bg-primary px-3 text-[15px] sm:px-4 font-bold text-primary-fg hover:bg-primary-hover hover:text-primary-fg">Probar gratis</Link>
        </nav>
      </header>

      <main id="contenido" tabIndex={-1} className="outline-none">
        <div className="mx-auto grid w-full max-w-[1120px] items-center gap-10 px-5 pb-14 pt-8 sm:px-8 sm:pb-20 sm:pt-14 lg:grid-cols-[1.15fr_1fr] lg:gap-14">
          <div className="flex flex-col gap-6">
            <span data-landing-enter className={`${eyebrow} mb-0`}>Para talleres de reparación</span>
            <h1 data-landing-enter className="auth-display auth-display-tight m-0 text-[clamp(36px,6vw,60px)] uppercase leading-[0.95] tracking-[-0.01em]">{HEADLINE}</h1>
            <p data-landing-enter className="m-0 max-w-[48ch] text-[17px] leading-normal text-text-2 sm:text-[19px]">{SUBHEAD}</p>
            <div data-landing-enter className="flex flex-col gap-3 sm:flex-row">
              <Link to="/register" className={ctaPrimary}>Probar gratis</Link>
              <Link to="/login" className={ctaGhost}>Ya tengo cuenta</Link>
            </div>
            <p data-landing-enter className="auth-mono m-0 text-xs uppercase tracking-[0.1em] text-text-2">{TRIAL_NOTE}</p>
          </div>
          <div data-landing-enter className="flex justify-center lg:justify-end">
            <RepairOrderMock />
          </div>
        </div>

        <Section id="funciones" title="Todo lo que pasa en el taller" eyebrowText="Funciones">
          <ul className="m-0 mt-10 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature, index) => (
              <li key={feature.title} className={`${card} ${index === FEATURES.length - 1 ? 'sm:col-span-2 lg:col-span-3' : ''}`}>
                <div className="flex items-center justify-between gap-3">
                  <h3 className="m-0 text-xl font-bold leading-tight">{feature.title}</h3>
                  {feature.pro ? <ProBadge /> : null}
                </div>
                <p className="mb-0 mt-3 text-[15px] leading-normal text-text-2">{feature.text}</p>
              </li>
            ))}
          </ul>
          <p className="auth-mono mb-0 mt-5 text-xs uppercase tracking-[0.08em] text-text-3">PRO: se incluye en la prueba de 14 días.</p>
        </Section>

        <Section id="como-funciona" title="Cómo funciona" eyebrowText="En 3 pasos">
          <ol className="m-0 mt-10 grid list-none gap-4 p-0 md:grid-cols-3">
            {STEPS.map((step, index) => (
              <li key={step.title} className={card}>
                <span className="auth-display text-[44px] leading-none text-primary" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                <h3 className="mb-0 mt-3 text-xl font-bold">{step.title}</h3>
                <p className="mb-0 mt-2 text-[15px] leading-normal text-text-2">{step.text}</p>
              </li>
            ))}
          </ol>
        </Section>

        <Section id="planes" title="Planes" eyebrowText="Empezá sin pagar">
          <div className="mt-10 grid gap-4 md:grid-cols-2">
            <PlanCard plan={PLAN_FREE} />
            <PlanCard plan={PLAN_PRO} />
          </div>
          <p className="mb-0 mt-5 rounded-xl border border-border bg-surface p-4 text-[15px] leading-normal text-text-2">{TRIAL_TEXT}</p>
        </Section>

        <Section id="preguntas" title="Preguntas frecuentes" eyebrowText="Dudas comunes">
          <div className="mt-10 flex flex-col gap-3">
            {FAQS.map((faq) => (
              <details key={faq.question} className="rounded-2xl border border-border bg-surface">
                <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-4 px-5 py-3 text-[17px] font-semibold">
                  <span>{faq.question}</span>
                  <svg className="landing-chevron shrink-0 text-text-2" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </summary>
                <p className="m-0 px-5 pb-5 text-[15px] leading-normal text-text-2">{faq.answer}</p>
              </details>
            ))}
          </div>
        </Section>

        <section aria-labelledby="cta-final-title" className="mx-auto w-full max-w-[1120px] px-5 pb-16 sm:px-8 sm:pb-24">
          <div className="flex flex-col items-start gap-5 rounded-3xl border border-border-strong bg-bg p-8 sm:p-12">
            <h2 id="cta-final-title" className={h2Class}>Ordená tu taller desde hoy.</h2>
            <p className="m-0 max-w-[46ch] text-[17px] text-text-2">Creá tu cuenta y probá todo OrdenFix durante 14 días.</p>
            <Link to="/register" className={ctaPrimary}>Probar gratis</Link>
            <p className="auth-mono m-0 text-xs uppercase tracking-[0.1em] text-text-2">{TRIAL_NOTE}</p>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-4 px-5 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p className="auth-mono m-0 text-xs uppercase tracking-[0.1em] text-text-2">© {year} OrdenFix</p>
          <nav aria-label="Legales" className="flex gap-5 text-[15px]">
            <Link to="/terminos" className="inline-flex min-h-11 items-center text-text-2 underline hover:text-text">Términos</Link>
            <Link to="/privacidad" className="inline-flex min-h-11 items-center text-text-2 underline hover:text-text">Privacidad</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
};
