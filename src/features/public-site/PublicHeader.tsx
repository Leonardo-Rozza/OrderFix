import { Link, NavLink } from 'react-router';
import { AuthMark } from '../../components/auth/AuthMark';
import { container } from './styles';

const pageLink = ({ isActive }: { isActive: boolean }) =>
  `inline-flex min-h-11 items-center px-3 text-[15px] font-semibold underline-offset-8 hover:text-primary ${isActive ? 'text-text underline decoration-primary decoration-2' : 'text-text-2'}`;

/** Brand, public pages and the two ways in. On phones the pages drop to a second row. */
export const PublicHeader = () => (
  <header className={`${container} flex flex-wrap items-center gap-x-2 py-4`}>
    <Link to="/" aria-label="OrdenFix, inicio" className="inline-flex min-h-11 items-center text-text hover:text-text">
      <AuthMark className="public-brand" />
    </Link>
    <nav aria-label="Principal" className="order-last -ml-3 flex w-full gap-1 md:order-none md:ml-6 md:w-auto">
      <NavLink to="/funciones" className={pageLink}>Funciones</NavLink>
      <NavLink to="/precios" className={pageLink}>Precios</NavLink>
    </nav>
    <nav aria-label="Acceso" className="ml-auto flex items-center gap-1 sm:gap-3">
      <Link to="/login" className="inline-flex min-h-11 items-center whitespace-nowrap rounded-xl px-2 text-[15px] font-semibold text-text hover:text-primary sm:px-4">Entrar</Link>
      <Link to="/register" className="inline-flex min-h-11 items-center whitespace-nowrap rounded-btn bg-primary px-3 text-[15px] font-bold text-primary-fg hover:bg-primary-hover hover:text-primary-fg sm:px-4">Probar gratis</Link>
    </nav>
  </header>
);
