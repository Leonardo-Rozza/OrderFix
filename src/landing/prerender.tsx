import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { FuncionesPage } from '../features/funciones/FuncionesPage';
import { LandingPage } from '../features/landing/LandingPage';
import { PricingPage } from '../features/precios/PricingPage';
import { PUBLIC_PAGES, type PublicPageMeta } from './pageMeta';

export { injectRootMarkup } from './injectRootMarkup';
export { applyPageMeta } from './pageMeta';

export interface RenderedPage {
  page: PublicPageMeta;
  markup: string;
}

const ENTRIES = [
  { page: PUBLIC_PAGES.landing, Component: LandingPage },
  { page: PUBLIC_PAGES.funciones, Component: FuncionesPage },
  { page: PUBLIC_PAGES.precios, Component: PricingPage },
];

/** SSR entry, built only by scripts/prerender-landing.mjs. Renders every public page. */
export const renderPages = (): RenderedPage[] =>
  ENTRIES.map(({ page, Component }) => ({
    page,
    markup: renderToString(
      <MemoryRouter initialEntries={[page.path]}>
        <Component />
      </MemoryRouter>,
    ),
  }));
