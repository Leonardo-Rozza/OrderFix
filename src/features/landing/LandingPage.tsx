import { PUBLIC_PAGES } from '../../landing/pageMeta';
import { ClosingCta } from '../public-site/ClosingCta';
import { Faq } from '../public-site/Faq';
import { PublicPage } from '../public-site/PublicPage';
import { DataOwnership } from './DataOwnership';
import { Hero } from './Hero';
import { Journey } from './Journey';
import { FAQS } from './landingContent';
import { Numbers } from './Numbers';
import { PlansTeaser } from './PlansTeaser';
import './landing.css';

/** Public landing at `/`. */
export const LandingPage = () => (
  <PublicPage title={PUBLIC_PAGES.landing.title}>
    <Hero />
    <Journey />
    <Numbers />
    <DataOwnership />
    <PlansTeaser />
    <Faq title="Preguntas frecuentes" questions={FAQS} />
    <ClosingCta />
  </PublicPage>
);
