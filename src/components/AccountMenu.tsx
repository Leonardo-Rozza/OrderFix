import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import {
  autoUpdate, flip, FloatingFocusManager, offset, shift,
  useClick, useDismiss, useFloating, useInteractions,
} from '@floating-ui/react';
import { accountMenuSections, isNavItemActive, isNavItemVisible } from '../config/nav';
import { useAuth } from '../store/auth.store';
import { useFunciones, useSuscripcionQuery } from '../api/queries/suscripcion.queries';
import { useSessionIdentity } from '../hooks/useSessionIdentity';
import { useEmpleadosVenCaja } from '../hooks/useEmpleadosVenCaja';
import { useSectionPrefetch } from '../hooks/useSectionPrefetch';
import { PreciosConfigModal } from './PreciosConfigModal';
import { getOfertaPro } from '../utils/ofertaPro';
import { trialLine } from '../utils/planStatus';

interface AccountMenuProps {
  accountMode?: boolean;
  restricted?: boolean;
  previewMode?: boolean;
}

const focusRing = 'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]';

/** Menú de cuenta de escritorio: identidad, consumo del plan gratis o días de prueba, Plan/Empleados/Cuenta y cierre de sesión. */
export const AccountMenu = ({ accountMode = false, restricted = false, previewMode = false }: AccountMenuProps) => {
  const [open, setOpen] = useState(false);
  const [preciosOpen, setPreciosOpen] = useState(false);
  const { isAdmin, logout } = useAuth();
  const identity = useSessionIdentity();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const prefetchHandlers = useSectionPrefetch();
  const funciones = useFunciones(!accountMode && !restricted);
  const empleadosVenCaja = useEmpleadosVenCaja();
  const { data: sus, isError } = useSuscripcionQuery(!accountMode && !restricted);

  const { refs, floatingStyles, context } = useFloating({
    open,
    onOpenChange: setOpen,
    placement: 'bottom-end',
    middleware: [offset(8), flip(), shift({ padding: 8 })],
    whileElementsMounted: autoUpdate,
  });
  const { getReferenceProps, getFloatingProps } = useInteractions([useClick(context), useDismiss(context)]);

  const items = accountMenuSections.filter((item) => restricted
    ? item.key === 'cuenta'
    : previewMode ? !item.adminOnly || isAdmin : isNavItemVisible(item, { isAdmin, funciones, empleadosVenCaja, soloLectura: funciones.soloLectura }));

  const prueba = sus ? trialLine(sus) : null;
  const limite = sus?.limiteReparacionesMes ?? null;
  const usados = sus?.reparacionesEsteMes ?? 0;
  const pct = limite ? Math.min(100, Math.round((usados / limite) * 100)) : 0;
  const ofrecePro = isAdmin && !isError && getOfertaPro(sus)?.contratacionDisponible === true;

  // El dólar y el recargo son del dueño y del taller, no de una vista previa ni de una cuenta restringida.
  const puedeConfigurarPrecios = isAdmin && !accountMode && !restricted && !previewMode;

  const handleLogout = () => {
    setOpen(false);
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <>
      <button
        ref={refs.setReference}
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={identity.isLoading
          ? 'Cuenta: perfil, plan y cerrar sesión'
          : `Cuenta de ${identity.nombre}: perfil, plan y cerrar sesión`}
        className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border border-border-strong bg-surface text-[13px] font-bold text-text transition-colors hover:bg-surface-3 ${focusRing}`}
        {...getReferenceProps()}
      >
        {identity.isLoading
          ? <span aria-hidden="true" className="ofx-skel h-full w-full rounded-full" />
          : <span aria-hidden="true">{identity.iniciales}</span>}
      </button>

      {open && (
        <FloatingFocusManager context={context} modal={false} returnFocus>
          <div
            // eslint-disable-next-line react-hooks/refs -- floating-ui callback ref, same pattern as DateInput
            ref={refs.setFloating}
            style={floatingStyles}
            role="group"
            aria-label="Cuenta"
            className="z-50 w-[292px] max-w-[calc(100vw-1rem)] rounded-2xl border border-border bg-surface p-2 shadow-lg"
            {...getFloatingProps()}
          >
            {identity.isLoading ? (
              <div role="status" aria-label="Cargando identidad de usuario" className="flex items-center gap-3 px-2 py-2">
                <div className="ofx-skel h-9 w-9 shrink-0 rounded-full" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="ofx-skel h-3.5 w-28 max-w-full rounded" />
                  <div className="ofx-skel h-3 w-36 max-w-full rounded" />
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3 px-2 py-2">
                <div
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary-soft text-sm font-bold text-primary-soft-fg"
                  aria-hidden="true"
                >
                  {identity.iniciales}
                </div>
                <div className="min-w-0 leading-tight">
                  <div className="truncate text-[13.5px] font-bold" title={identity.nombre}>{identity.nombre}</div>
                  <div className="truncate text-[12px] font-semibold text-text-2">{identity.rolVisible}</div>
                  {identity.email && identity.email !== identity.nombre ? (
                    <div className="truncate text-[11.5px] text-text-3" title={identity.email}>{identity.email}</div>
                  ) : null}
                  <div className="truncate text-[11.5px] text-text-3" title={identity.taller}>{identity.taller}</div>
                </div>
              </div>
            )}

            {identity.isError ? (
              <button
                type="button"
                onClick={() => void identity.refetch()}
                className={`flex min-h-11 w-full items-center justify-center rounded-lg px-3 text-[12.5px] font-bold text-primary transition-colors hover:bg-primary-soft ${focusRing}`}
              >
                Reintentar perfil
              </button>
            ) : null}

            {!accountMode && !restricted && limite != null && (
              <Link
                to="/planes"
                {...prefetchHandlers('/planes')}
                onClick={() => setOpen(false)}
                className={`my-1 block rounded-lg bg-surface-2 px-3 py-2.5 transition hover:bg-surface-3 ${focusRing}`}
              >
                <div className="mb-1.5 flex items-center justify-between text-[12px]">
                  <span className="font-bold text-text-2">{sus?.plan === 'PRO' ? 'PRO pausado' : 'Plan gratis'}</span>
                  <span className="font-mono font-bold text-text-3">{usados}/{limite}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-surface-3">
                  <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: pct >= 80 ? 'var(--warning)' : 'var(--primary)' }} />
                </div>
                <div className="mt-1.5 text-[11.5px] font-bold text-primary">{ofrecePro ? 'Ver opciones PRO →' : 'Ver plan del taller →'}</div>
              </Link>
            )}

            {!accountMode && !restricted && prueba && (
              <Link
                to="/planes"
                {...prefetchHandlers('/planes')}
                onClick={() => setOpen(false)}
                className={`my-1 block rounded-lg bg-primary-soft px-3 py-2.5 text-primary-soft-fg transition hover:opacity-90 ${focusRing}`}
              >
                <div className="text-[12px] font-bold">{prueba}</div>
                <div className="mt-1 text-[11.5px] font-bold">Ver plan del taller →</div>
              </Link>
            )}

            <div className="my-1 border-t border-border" />
            {items.map((item) => {
              const current = isNavItemActive(item, pathname);
              return (
                <Link
                  key={item.key}
                  to={item.path}
                  {...prefetchHandlers(item.path)}
                  onClick={() => setOpen(false)}
                  aria-current={current ? 'page' : undefined}
                  className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-[14px] font-semibold transition-colors ${focusRing} ${
                    current ? 'bg-primary-soft text-primary-soft-fg' : 'text-text hover:bg-surface-2'
                  }`}
                >
                  <span className="grid h-5 w-5 place-items-center text-text-2">{item.icon}</span>
                  {item.label}
                </Link>
              );
            })}
            {puedeConfigurarPrecios && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setPreciosOpen(true);
                }}
                className={`flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-[14px] font-semibold text-text transition-colors hover:bg-surface-2 ${focusRing}`}
              >
                <span className="grid h-5 w-5 place-items-center text-text-2">
                  <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 2v20M17 6.5C16 5 14.2 4 12 4c-2.8 0-5 1.4-5 3.5S9.2 11 12 11.5s5 1.4 5 3.5-2.2 3.5-5 3.5c-2.2 0-4-1-5-2.5" />
                  </svg>
                </span>
                Dólar y precios
              </button>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className={`flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-[14px] font-semibold text-text transition-colors hover:bg-danger-soft hover:text-danger-fg ${focusRing}`}
            >
              <span className="grid h-5 w-5 place-items-center">
                <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h4a3 3 0 0 1 3 3v1" />
                </svg>
              </span>
              Cerrar sesión
            </button>
          </div>
        </FloatingFocusManager>
      )}
      {puedeConfigurarPrecios && <PreciosConfigModal isOpen={preciosOpen} onClose={() => setPreciosOpen(false)} />}
    </>
  );
};
