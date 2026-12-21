import { Link } from 'react-router';
import { PUBLIC_PAGES } from '../../landing/pageMeta';
import { ClosingCta } from '../public-site/ClosingCta';
import { PublicPage } from '../public-site/PublicPage';
import { container, h1Class, lead } from '../public-site/styles';
import { MODULES } from './funcionesContent';
import { ModuleBlock } from './ModuleBlock';
import { useCurrentSection } from './useCurrentSection';
import './funciones.css';

const IDS = MODULES.map((module) => module.id);

export const FuncionesPage = () => {
  const current = useCurrentSection(IDS);

  return (
    <PublicPage title={PUBLIC_PAGES.funciones.title}>
      <div className={`${container} pb-6 pt-8 sm:pt-12`}>
        <h1 className={`${h1Class} max-w-[16ch]`}>Qué hace OrdenFix en tu taller</h1>
        <p className={`${lead} mt-5`}>Parte por parte, lo que resuelve cada pantalla.</p>
      </div>
      <div className={`${container} lg:grid lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-12`}>
        <nav aria-label="En esta página" className="module-index">
          <ul>
            {MODULES.map((module) => (
              <li key={module.id}>
                {/* A router link, so ScrollRestoration scrolls to the section instead of undoing the jump. */}
                <Link to={{ hash: module.id }} aria-current={module.id === current ? 'location' : undefined}>{module.title}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="min-w-0">
          {MODULES.map((module, index) => (
            <ModuleBlock key={module.id} module={module} flip={index % 2 === 1} />
          ))}
        </div>
      </div>
      <ClosingCta />
    </PublicPage>
  );
};
