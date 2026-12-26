import { useContext, type ReactNode } from 'react';
import { AccountProfileContext } from '../router/accountProfile';
import { TopBar } from '../components/TopBar';
import { Navbar } from '../components/Navbar';
import { BottomNav } from '../components/BottomNav';
import { LimitePlanModal } from '../components/LimitePlanModal';
import { EmailVerificacionBanner } from '../components/EmailVerificacionBanner';
import { FotosSinGuardarBanner } from '../components/FotosSinGuardarBanner';
import { VersionNuevaBanner } from '../components/VersionNuevaBanner';
import { pageFrame } from '../components/ui';
import { usePageTitle } from '../hooks/usePageTitle';

interface DashboardLayoutProps {
  children: ReactNode;
  /** Título de la página: título del documento y h1 visualmente oculto en todos los anchos. */
  title?: string;
  /** La página dibuja su propio h1 visible: no se agrega el oculto. */
  ownHeading?: boolean;
  /** Cuenta se valida por perfil y no consulta ni exige el estado comercial. */
  accountMode?: boolean;
}

export const DashboardLayout = ({ children, title, ownHeading = false, accountMode = false }: DashboardLayoutProps) => {
  usePageTitle(title);
  const profile = useContext(AccountProfileContext);
  const restricted = profile?.accesoTaller === 'RESTRICTED';
  const previewMode = profile?.usuario.emailVerificado === false;
  const accountOnly = accountMode || restricted || previewMode;
  return (
  // `data-app-shell` scopes the reserved scrollbar space (index.css) to the app: public pages do not change.
  <div data-app-shell className="min-h-dvh bg-bg text-text">
    <a
      href="#contenido"
      className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-[14px] focus:font-bold focus:text-primary-fg focus:shadow-lg"
    >
      Saltar al contenido
    </a>
    <div className="flex min-h-dvh flex-col">
      <VersionNuevaBanner />
      <FotosSinGuardarBanner />
      <EmailVerificacionBanner />
      <TopBar accountMode={accountOnly} restricted={restricted} previewMode={previewMode} />
      <Navbar restricted={restricted} accountMode={accountOnly} previewMode={previewMode} />
      <main id="contenido" tabIndex={-1} className="flex-1 py-5 outline-none lg:py-6">
        {title && !ownHeading ? <h1 className="sr-only">{title}</h1> : null}
        <div className={pageFrame}>{children}</div>
      </main>
      <BottomNav accountMode={accountOnly} restricted={restricted} previewMode={previewMode} />
    </div>
    {!accountOnly && <LimitePlanModal />}
  </div>
);
};
