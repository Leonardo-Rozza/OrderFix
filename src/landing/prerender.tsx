import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { LandingPage } from '../features/landing/LandingPage';

export { injectRootMarkup } from './injectRootMarkup';

/** SSR entry, built only by scripts/prerender-landing.mjs. Renders the landing at `/`. */
export const renderLanding = (): string =>
  renderToString(
    <MemoryRouter initialEntries={['/']}>
      <LandingPage />
    </MemoryRouter>,
  );
