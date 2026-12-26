import { Link, NavLink, useNavigate } from 'react-router';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemeToggle';
import { AccountMenu } from './AccountMenu';
import { pageFrame } from './ui';
import { isNavItemVisible, navItems, topBarSections } from '../config/nav';
import { useAuth } from '../store/auth.store';
import { useFunciones } from '../api/queries/suscripcion.queries';
import { useSessionIdentity } from '../hooks/useSessionIdentity';
import { useEmpleadosVenCaja } from '../hooks/useEmpleadosVenCaja';
import { useSectionPrefetch } from '../hooks/useSectionPrefetch';

interface TopBarProps {
  accountMode?: boolean;
  restricted?: boolean;
  previewMode?: boolean;
}

const focusRing = 'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]';

/** Barra superior de escritorio (lg+): marca, secciones centradas, "+" y cuenta. En mobile se usa Navbar + BottomNav. */
export const TopBar = ({ accountMode = false, restricted = false, previewMode = false }: TopBarProps) => {
  const { isAdmin } = useAuth();
  const identity = useSessionIdentity();
  const navigate = useNavigate();
  const prefetchHandlers = useSectionPrefetch();
  const funciones = useFunciones(!accountMode && !restricted);
  const empleadosVenCaja = useEmpleadosVenCaja();
  const items = restricted
    ? navItems.filter((item) => item.key === 'cuenta')
    : topBarSections.filter((item) => previewMode ? !item.adminOnly || isAdmin : isNavItemVisible(item, { isAdmin, funciones, empleadosVenCaja, soloLectura: funciones.soloLectura }));
  const homeLabel = restricted ? 'Ir a Cuenta' : 'Ir al inicio';
  const canCreate = !accountMode && !restricted && !previewMode;

  return (
    <header className="sticky top-0 z-30 hidden border-b border-border bg-bg/90 backdrop-blur lg:block">
      <div className={`${pageFrame} grid grid-cols-[1fr_minmax(0,max-content)_1fr] items-center gap-4 py-2.5 min-[1200px]:gap-6`}>
        <div className="flex min-w-0 items-center justify-self-start">
          <Link
            to={restricted ? '/cuenta' : '/dashboard'}
            aria-label={identity.isLoading
              ? `OrdenFix — Cargando taller — ${homeLabel}`
              : `OrdenFix — Taller ${identity.taller} — ${homeLabel}`}
            className={`rounded-lg text-text transition hover:opacity-80 hover:text-text ${focusRing}`}
          >
            <Logo size={32} className="gap-2.5" wordmarkClassName="hidden min-[1200px]:inline" />
          </Link>
        </div>

        <nav
          aria-label="Principal"
          className="flex min-w-0 max-w-full flex-nowrap gap-1 justify-self-center overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {items.map((item) => (
            <NavLink
              key={item.key}
              to={item.path}
              {...prefetchHandlers(item.path)}
              viewTransition
              className={({ isActive }) =>
                `relative inline-flex min-h-11 items-center whitespace-nowrap px-2 pb-0.5 min-[1200px]:px-2.5 text-[15px] font-medium transition-colors ${focusRing} ${
                  isActive ? 'text-text hover:text-text' : 'text-text-2 hover:text-text'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {item.mobileLabel ?? item.label}
                  {/* Its own element, with a name of its own, so it slides to the next section (index.css). */}
                  {isActive && (
                    <span
                      data-nav-mark
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-0.5 bg-primary [view-transition-name:nav-active]"
                    />
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2.5 justify-self-end">
          {canCreate && (
            <button
              type="button"
              onClick={() => navigate('/reparaciones?nuevo=1')}
              aria-label="Nueva reparación"
              title="Nueva reparación"
              className={`inline-flex h-11 min-w-11 items-center justify-center rounded-btn bg-primary px-3 text-primary-fg transition hover:bg-primary-hover ${focusRing}`}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </button>
          )}
          <ThemeToggle className="h-11 w-11" />
          {identity.isError ? (
            <button
              type="button"
              onClick={() => void identity.refetch()}
              aria-label="Reintentar perfil"
              title="Reintentar perfil"
              className={`grid h-11 w-11 place-items-center rounded-full border border-danger text-danger-fg transition-colors hover:bg-danger-soft ${focusRing}`}
            >
              <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M20 11a8.1 8.1 0 0 0-15.5-2M4 4v5h5M4 13a8.1 8.1 0 0 0 15.5 2M20 20v-5h-5" />
              </svg>
            </button>
          ) : null}
          <AccountMenu accountMode={accountMode} restricted={restricted} previewMode={previewMode} />
        </div>
      </div>
    </header>
  );
};
