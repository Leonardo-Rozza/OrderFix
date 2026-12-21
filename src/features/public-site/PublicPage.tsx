import type { ReactNode, Ref } from 'react';
import { useAuthPageChrome } from '../../components/auth/useAuthPageChrome';
import { usePageTitle } from '../../hooks/usePageTitle';
import { PublicFooter } from './PublicFooter';
import { PublicHeader } from './PublicHeader';
import '../../components/auth/auth.css';
import './public.css';

interface Props {
  /** Full document title. */
  title: string;
  ref?: Ref<HTMLDivElement>;
  children: ReactNode;
}

/** Shell of the public site. Prerendered at build time, so it must render without a browser. */
export const PublicPage = ({ title, ref, children }: Props) => {
  usePageTitle(title, { brand: false });
  useAuthPageChrome();

  return (
    <div ref={ref} className="auth-a public-a relative">
      <a href="#contenido" className="public-skip">Saltar al contenido</a>
      <PublicHeader />
      <main id="contenido" tabIndex={-1} className="outline-none">{children}</main>
      <PublicFooter />
    </div>
  );
};
