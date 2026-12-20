import { useState } from 'react';
import { NavLink, useLocation } from 'react-router';
import { isNavItemActive, isNavItemVisible, mobileMoreItems, mobileNavItems, navItems } from '../config/nav';
import { useFunciones } from '../api/queries/suscripcion.queries';
import { useAuth } from '../store/auth.store';
import { useSectionPrefetch } from '../hooks/useSectionPrefetch';
import { useEmpleadosVenCaja } from '../hooks/useEmpleadosVenCaja';
import { MobileMoreMenu } from './MobileMoreMenu';
import { PreciosConfigModal } from './PreciosConfigModal';

/** Barra de navegación inferior (solo mobile). */
export const BottomNav = ({ accountMode = false, restricted = false, previewMode = false }: { accountMode?: boolean; restricted?: boolean; previewMode?: boolean }) => {
  const [moreOpen, setMoreOpen] = useState(false);
  const [preciosOpen, setPreciosOpen] = useState(false);
  const { pathname } = useLocation();
  const { isAdmin } = useAuth();
  const prefetchHandlers = useSectionPrefetch();
  const funciones = useFunciones(!accountMode && !restricted);
  const empleadosVenCaja = useEmpleadosVenCaja();
  const items = restricted ? navItems.filter((item) => item.key === 'cuenta') : mobileNavItems;
  const visibleMoreItems = mobileMoreItems.filter((item) =>
    previewMode ? !item.adminOnly || isAdmin : isNavItemVisible(item, { isAdmin, funciones, empleadosVenCaja, soloLectura: funciones.soloLectura })
  );
  // Mismas reglas que en el menú de cuenta de escritorio.
  const puedeConfigurarPrecios = isAdmin && !accountMode && !restricted && !previewMode;
  const moreActive = mobileMoreItems.some((item) => isNavItemActive(item, pathname));

  return (
    <>
      <nav aria-label="Principal" className="sticky bottom-0 z-30 flex rounded-t-2xl border-t border-border bg-surface px-1 pb-[max(0.375rem,env(safe-area-inset-bottom))] pt-1.5 shadow-[0_-4px_14px_rgba(0,0,0,0.08)] lg:hidden">
        {items.map((item) => (
          <NavLink
            key={item.key}
            to={item.path}
            {...prefetchHandlers(item.path)}
            viewTransition
            className={({ isActive }) =>
              `flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg py-1 font-bold transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] ${
                isActive ? 'text-text' : 'text-text-3'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span className={`grid h-7 w-12 place-items-center rounded-full transition-colors ${isActive ? 'bg-primary-soft text-primary-soft-fg' : ''}`}>
                  {item.icon}
                </span>
                <span className="text-[11px] font-bold leading-none">{item.mobileLabel ?? item.label}</span>
              </>
            )}
          </NavLink>
        ))}
        {!restricted && <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={moreOpen}
          aria-current={moreActive ? 'page' : undefined}
          onClick={() => setMoreOpen(true)}
          className={`flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 font-bold transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] ${
            moreActive ? 'text-text' : 'text-text-3'
          }`}
        >
          <span className={`grid h-7 w-12 place-items-center rounded-full transition-colors ${moreActive ? 'bg-primary-soft text-primary-soft-fg' : ''}`}>
            <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <rect x="4" y="4" width="6" height="6" rx="1.5" />
              <rect x="14" y="4" width="6" height="6" rx="1.5" />
              <rect x="4" y="14" width="6" height="6" rx="1.5" />
              <rect x="14" y="14" width="6" height="6" rx="1.5" />
            </svg>
          </span>
          <span className="text-[11px] font-bold leading-none">Más</span>
        </button>}
      </nav>

      {!restricted && <MobileMoreMenu
        isOpen={moreOpen}
        onClose={() => setMoreOpen(false)}
        items={visibleMoreItems}
        onOpenPrecios={puedeConfigurarPrecios ? () => setPreciosOpen(true) : undefined}
      />}
      {puedeConfigurarPrecios && <PreciosConfigModal isOpen={preciosOpen} onClose={() => setPreciosOpen(false)} />}
    </>
  );
};
