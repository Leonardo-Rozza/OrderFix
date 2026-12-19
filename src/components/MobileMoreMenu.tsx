import { Link, useLocation } from 'react-router';
import { isNavItemActive, type NavItem } from '../config/nav';
import { Modal } from './Modal';
import { useSectionPrefetch } from '../hooks/useSectionPrefetch';

interface MobileMoreMenuProps {
  isOpen: boolean;
  onClose: () => void;
  items: readonly NavItem[];
  /** Si viene, se ofrece "Dólar y precios" (solo administradores) y se cierra la bandeja al elegirlo. */
  onOpenPrecios?: () => void;
}

/** Bandeja secundaria de herramientas para viewports donde la barra superior de escritorio no existe. */
export const MobileMoreMenu = ({ isOpen, onClose, items, onOpenPrecios }: MobileMoreMenuProps) => {
  const { pathname } = useLocation();
  const prefetchHandlers = useSectionPrefetch();

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Más herramientas" size="sm" bodyClassName="pt-3">
      <p className="mb-3 text-[13px] leading-relaxed text-text-2">
        Accedé a las demás secciones habilitadas para tu taller.
      </p>
      <nav aria-label="Más secciones" className="grid grid-cols-2 gap-2.5">
        {items.map((item) => {
          const current = isNavItemActive(item, pathname);
          return (
            <Link
              key={item.key}
              to={item.path}
              {...prefetchHandlers(item.path)}
              onClick={onClose}
              aria-current={current ? 'page' : undefined}
              className={`flex min-h-[76px] min-w-0 touch-manipulation flex-col items-start justify-between gap-3 rounded-xl border px-3.5 py-3 text-left transition focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] ${
                current
                  ? 'border-primary bg-primary-soft text-primary-soft-fg'
                  : 'border-border bg-surface-2 text-text hover:border-border-strong hover:bg-surface-3'
              }`}
            >
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-surface text-text-2 shadow-sm">
                {item.icon}
              </span>
              <span className="truncate text-[13.5px] font-extrabold">{item.label}</span>
            </Link>
          );
        })}
        {onOpenPrecios && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenPrecios();
            }}
            className="flex min-h-[76px] min-w-0 touch-manipulation flex-col items-start justify-between gap-3 rounded-xl border border-border bg-surface-2 px-3.5 py-3 text-left text-text transition hover:border-border-strong hover:bg-surface-3 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]"
          >
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-surface text-text-2 shadow-sm">
              <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 2v20M17 6.5C16 5 14.2 4 12 4c-2.8 0-5 1.4-5 3.5S9.2 11 12 11.5s5 1.4 5 3.5-2.2 3.5-5 3.5c-2.2 0-4-1-5-2.5" />
              </svg>
            </span>
            <span className="truncate text-[13.5px] font-extrabold">Dólar y precios</span>
          </button>
        )}
      </nav>
    </Modal>
  );
};
