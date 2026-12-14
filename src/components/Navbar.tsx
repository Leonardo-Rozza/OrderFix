import { Link, useNavigate } from 'react-router';
import { useAuth } from '../store/auth.store';
import { ThemeToggle } from './ThemeToggle';
import { Logo } from './Logo';
import { useSessionIdentity } from '../hooks/useSessionIdentity';

interface NavbarProps {
  restricted?: boolean;
  accountMode?: boolean;
  previewMode?: boolean;
}

/** Cabecera mobile (<lg): marca, taller, tema y cierre de sesión. En desktop se usa TopBar. */
export const Navbar = ({ restricted = false, accountMode = false, previewMode = false }: NavbarProps) => {
  const { logout } = useAuth();
  const identity = useSessionIdentity();
  const navigate = useNavigate();
  const canCreate = !restricted && !accountMode && !previewMode;
  const homeLabel = restricted ? 'Ir a Cuenta' : 'Ir al inicio';

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <header className="sticky top-0 z-30 h-16 border-b border-border bg-bg/90 backdrop-blur lg:hidden">
      <div className="flex h-full items-center justify-between gap-1.5 px-3 min-[380px]:gap-2 min-[380px]:px-4">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <Link
            to={restricted ? '/cuenta' : '/dashboard'}
            className="flex min-w-0 flex-1 items-center gap-2 rounded-lg text-text hover:text-text"
            aria-label={identity.isLoading
              ? `OrdenFix — Cargando taller — ${homeLabel}`
              : `OrdenFix — Taller ${identity.taller} — ${homeLabel}`}
          >
            <Logo size={32} withText={false} className="shrink-0" />
            <span className="min-w-0 leading-tight">
              <span className="block truncate font-display text-[16px] uppercase tracking-[0.08em]">OrdenFix</span>
              {identity.isLoading ? (
                <span
                  role="status"
                  aria-label="Cargando taller"
                  className="ofx-skel mt-1 block h-2.5 w-20 max-w-full rounded"
                />
              ) : (
                <span
                  className="block truncate text-[11px] font-semibold text-text-3"
                  title={identity.taller}
                  aria-label={`Taller: ${identity.taller}`}
                >
                  {identity.taller}
                </span>
              )}
            </span>
          </Link>
        </div>

        <div className="flex shrink-0 items-center gap-1 min-[380px]:gap-1.5 sm:gap-2.5">
          {identity.isError ? (
            <button
              type="button"
              onClick={() => void identity.refetch()}
              aria-label="Reintentar perfil"
              title="Reintentar perfil"
              className="grid h-11 w-11 place-items-center rounded-full border border-border-strong bg-surface text-primary transition-colors hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]"
            >
              <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M20 11a8.1 8.1 0 0 0-15.5-2M4 4v5h5M4 13a8.1 8.1 0 0 0 15.5 2M20 20v-5h-5" />
              </svg>
            </button>
          ) : null}
          {canCreate && (
            <button
              type="button"
              onClick={() => navigate('/reparaciones?nuevo=1')}
              aria-label="Nueva reparación"
              title="Nueva reparación"
              className="grid h-11 w-11 place-items-center rounded-full bg-primary text-primary-fg transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]"
            >
              <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </button>
          )}
          <ThemeToggle className="h-11 w-11" />
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Cerrar sesión"
            title="Cerrar sesión"
            className="grid h-11 w-11 place-items-center rounded-full border border-border-strong bg-surface text-text-2 transition-colors hover:border-danger hover:text-danger-fg focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]"
          >
            <svg viewBox="0 0 24 24" width={17} height={17} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <path d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h4a3 3 0 0 1 3 3v1" />
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
};
