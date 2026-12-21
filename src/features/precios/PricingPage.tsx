import { PUBLIC_PAGES } from '../../landing/pageMeta';
import { PublicPage } from '../public-site/PublicPage';
import { container, h1Class } from '../public-site/styles';

export const PricingPage = () => (
  <PublicPage title={PUBLIC_PAGES.precios.title}>
    <div className={`${container} py-12`}>
      <h1 className={h1Class}>Empezá gratis. Pasate a PRO cuando el taller crezca.</h1>
    </div>
  </PublicPage>
);
