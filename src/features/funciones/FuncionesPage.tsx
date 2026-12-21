import { PUBLIC_PAGES } from '../../landing/pageMeta';
import { PublicPage } from '../public-site/PublicPage';
import { container, h1Class } from '../public-site/styles';

export const FuncionesPage = () => (
  <PublicPage title={PUBLIC_PAGES.funciones.title}>
    <div className={`${container} py-12`}>
      <h1 className={h1Class}>Qué hace OrdenFix en tu taller</h1>
    </div>
  </PublicPage>
);
