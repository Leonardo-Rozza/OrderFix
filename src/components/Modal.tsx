import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
  type HTMLAttributes,
  type ReactNode,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';

type ModalLayer = 'base' | 'guard' | 'global';

interface ModalProps {
  isOpen: boolean;
  onClose: (invoker?: HTMLElement | null) => void;
  title: string;
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  /** Contenido persistente fuera de la zona desplazable (normalmente FormActions). */
  footer?: ReactNode;
  /** Impide cerrar por Escape, backdrop o el botón de cierre durante una operación crítica. */
  preventClose?: boolean;
  /** Mantiene visible un diálogo inferior, pero lo vuelve inerte mientras hay otra capa activa. */
  suspended?: boolean;
  /** Capa visual y accesible: formulario, confirmación o aviso global. */
  layer?: ModalLayer;
  initialFocusRef?: RefObject<HTMLElement | null>;
  restoreFocusRef?: RefObject<HTMLElement | null>;
  restoreFocusOnClose?: boolean;
  restoreFocusOnCloseRef?: RefObject<boolean>;
  showCloseButton?: boolean;
  ariaDescribedBy?: string;
  bodyClassName?: string;
  /** Panel pegado abajo en cualquier ancho, con este alto. Su movimiento lo pone `useSheetMotion`. */
  sheetHeight?: string;
  /** Antes del título: volver al paso anterior. */
  headerStart?: ReactNode;
}

const sizeClasses: Record<NonNullable<ModalProps['size']>, string> = {
  sm: 'sm:max-w-md',
  md: 'sm:max-w-lg',
  lg: 'sm:max-w-2xl',
  xl: 'sm:max-w-4xl',
};

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), [contenteditable="true"], [tabindex]:not([tabindex="-1"])';

const getFocusable = (container: HTMLElement) =>
  Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((element) => {
    const style = window.getComputedStyle(element);
    return style.display !== 'none' && style.visibility !== 'hidden' && !element.closest('[hidden]');
  });

const layerPriority: Record<ModalLayer, number> = {
  base: 0,
  guard: 1,
  global: 2,
};

const openModalLayers = new Map<symbol, { layer: ModalLayer; order: number }>();
const modalStackListeners = new Set<() => void>();
let modalStackOrder = 0;

const notifyModalStack = () => {
  modalStackListeners.forEach((listener) => listener());
};

const subscribeModalStack = (listener: () => void) => {
  modalStackListeners.add(listener);
  return () => {
    modalStackListeners.delete(listener);
  };
};

const topmostModalId = () => {
  let topmostId: symbol | null = null;
  let topmostPriority = Number.NEGATIVE_INFINITY;
  let topmostOrder = Number.NEGATIVE_INFINITY;

  openModalLayers.forEach((entry, id) => {
    const priority = layerPriority[entry.layer];
    if (
      priority > topmostPriority
      || (priority === topmostPriority && entry.order > topmostOrder)
    ) {
      topmostId = id;
      topmostPriority = priority;
      topmostOrder = entry.order;
    }
  });

  return topmostId;
};

const registerModalLayer = (id: symbol, layer: ModalLayer) => {
  modalStackOrder += 1;
  openModalLayers.set(id, { layer, order: modalStackOrder });
  notifyModalStack();

  return () => {
    openModalLayers.delete(id);
    notifyModalStack();
  };
};

const setGlobalBackgroundInert = (activeLayer: HTMLElement) => {
  const snapshots = Array.from(document.body.children)
    .filter((element): element is HTMLElement => element instanceof HTMLElement && element !== activeLayer)
    .map((element) => ({
      element,
      ariaHidden: element.getAttribute('aria-hidden'),
      hadInert: element.hasAttribute('inert'),
    }));

  snapshots.forEach(({ element }) => {
    element.setAttribute('aria-hidden', 'true');
    element.setAttribute('inert', '');
  });

  return () => {
    snapshots.forEach(({ element, ariaHidden, hadInert }) => {
      if (!element.isConnected) return;
      if (ariaHidden === null) element.removeAttribute('aria-hidden');
      else element.setAttribute('aria-hidden', ariaHidden);
      if (!hadInert) element.removeAttribute('inert');
    });
  };
};

let bodyScrollLockCount = 0;
let bodyScrollSnapshot: { overflow: string; overscrollBehavior: string } | null = null;

const lockBodyScroll = () => {
  if (bodyScrollLockCount === 0) {
    bodyScrollSnapshot = {
      overflow: document.body.style.overflow,
      overscrollBehavior: document.body.style.overscrollBehavior,
    };
    document.body.style.overflow = 'hidden';
    document.body.style.overscrollBehavior = 'none';
  }
  bodyScrollLockCount += 1;

  return () => {
    bodyScrollLockCount = Math.max(0, bodyScrollLockCount - 1);
    if (bodyScrollLockCount !== 0 || !bodyScrollSnapshot) return;
    document.body.style.overflow = bodyScrollSnapshot.overflow;
    document.body.style.overscrollBehavior = bodyScrollSnapshot.overscrollBehavior;
    bodyScrollSnapshot = null;
  };
};

export const FormActions = ({ className = '', children, ...props }: HTMLAttributes<HTMLDivElement>) => (
  <div
    className={`flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:justify-end [&>*]:min-h-11 [&>*]:w-full sm:[&>*]:min-h-0 sm:[&>*]:w-auto ${className}`}
    {...props}
  >
    {children}
  </div>
);

export const Modal = ({
  isOpen,
  onClose,
  title,
  children,
  size = 'md',
  footer,
  preventClose = false,
  suspended = false,
  layer = 'base',
  initialFocusRef,
  restoreFocusRef,
  restoreFocusOnClose = true,
  restoreFocusOnCloseRef,
  showCloseButton = true,
  ariaDescribedBy,
  bodyClassName = '',
  sheetHeight,
  headerStart,
}: ModalProps) => {
  const isSheet = sheetHeight !== undefined;
  const titleId = useId();
  const modalId = useRef(Symbol('modal'));
  const viewportRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const lastFocused = useRef<HTMLElement | null>(null);
  const hasAutoFocused = useRef(false);
  const isTopmost = useSyncExternalStore(
    subscribeModalStack,
    () => {
      const topmostId = topmostModalId();
      return topmostId === null || topmostId === modalId.current;
    },
    () => true,
  );
  const stackSuspended = isOpen && !isTopmost;
  const effectiveSuspended = suspended || stackSuspended;

  useLayoutEffect(() => {
    if (!isOpen) return;
    return registerModalLayer(modalId.current, layer);
  }, [isOpen, layer]);

  // Cerrar con Escape + atrapar el foco dentro del diálogo (Tab cíclico).
  useEffect(() => {
    if (!isOpen || effectiveSuspended) return;

    const onKeyDown = (event: KeyboardEvent) => {
      // Un control compuesto (por ejemplo Combobox) puede consumir Escape primero.
      if (event.defaultPrevented) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        if (!preventClose) onClose();
        return;
      }

      if (event.key !== 'Tab' || !panelRef.current) return;
      const focusables = getFocusable(panelRef.current);
      if (focusables.length === 0) {
        event.preventDefault();
        panelRef.current.focus();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (!panelRef.current.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [effectiveSuspended, isOpen, onClose, preventClose]);

  // Bloquear el scroll del fondo mientras está abierto.
  useLayoutEffect(() => {
    if (!isOpen) return;
    return lockBodyScroll();
  }, [isOpen]);

  // La capa global vive fuera de #root y vuelve inerte todo el fondo real.
  useLayoutEffect(() => {
    if (!isOpen || layer !== 'global' || effectiveSuspended || !viewportRef.current) return;
    return setGlobalBackgroundInert(viewportRef.current);
  }, [effectiveSuspended, isOpen, layer]);

  // Recordar el invocador al abrir y restaurarlo sólo al cerrar la capa.
  useLayoutEffect(() => {
    if (!isOpen) return;
    lastFocused.current = document.activeElement as HTMLElement | null;
    hasAutoFocused.current = false;
    const explicitRestoreTarget = restoreFocusRef?.current;

    return () => {
      hasAutoFocused.current = false;
      if (!restoreFocusOnClose) return;
      const restoreTarget = explicitRestoreTarget ?? lastFocused.current;
      // React limpia los layout effects antes de terminar todas las mutaciones
      // del commit. En WebKit, enfocar en ese instante falla si el destino aún
      // pertenece al modal inferior marcado como `inert`. Esperar al microtask
      // permite que React quite la suspensión antes de restaurar el foco.
      queueMicrotask(() => {
        // Se consulta el valor más reciente a propósito: descartar puede
        // desactivar la restauración después de montar esta capa.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        if (restoreFocusOnCloseRef?.current === false) return;
        if (!restoreTarget?.isConnected || restoreTarget.closest('[inert]')) return;

        // Si otra capa distinta quedó activa en el mismo commit, su foco
        // inicial tiene prioridad sobre el invocador del modal que cerró.
        const activeDialog = document.querySelector<HTMLElement>('[role="dialog"][aria-modal="true"]');
        if (activeDialog && !activeDialog.contains(restoreTarget)) return;

        restoreTarget.focus();
      });
    };
  }, [isOpen, restoreFocusOnClose, restoreFocusOnCloseRef, restoreFocusRef]);

  // Enfocar una sola vez. Suspender/reanudar el modal inferior no roba foco.
  useLayoutEffect(() => {
    if (!isOpen || effectiveSuspended || hasAutoFocused.current) return;
    hasAutoFocused.current = true;
    const panel = panelRef.current;
    if (!panel) return;
    const body = panel.querySelector<HTMLElement>('[data-modal-body]');
    const first = (body ? getFocusable(body)[0] : undefined) ?? getFocusable(panel)[0];
    // En iOS enfocar un `select` lo despliega sin que nadie lo haya tocado: ahí el foco queda en el diálogo.
    const initialFocus = initialFocusRef?.current ?? (first instanceof HTMLSelectElement ? panel : first) ?? panel;
    // Un panel entra desde fuera de la pantalla: seguir al foco lo haría saltar.
    initialFocus.focus({ preventScroll: isSheet });
  }, [effectiveSuspended, initialFocusRef, isOpen, isSheet]);

  if (!isOpen) return null;
  const hasFooter = footer !== undefined && footer !== null;

  const requestClose = (invoker?: HTMLElement | null) => {
    if (!preventClose && !effectiveSuspended) {
      onClose(invoker ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null));
    }
  };

  const layerClass = layer === 'global' ? 'z-[110]' : layer === 'guard' ? 'z-[90]' : 'z-50';

  const modal = (
    <div
      ref={viewportRef}
      className={`ofx-modal-viewport fixed inset-0 flex min-h-0 items-end justify-center ${isSheet ? 'overflow-clip' : 'overflow-hidden sm:items-center sm:p-4'} ${layerClass} ${effectiveSuspended ? 'pointer-events-none' : ''}`}
      data-modal-layer={layer}
      data-modal-sheet={isSheet || undefined}
      data-modal-suspended={effectiveSuspended ? 'true' : undefined}
      aria-hidden={effectiveSuspended ? 'true' : undefined}
      inert={effectiveSuspended || undefined}
    >
      <div
        data-modal-backdrop
        className={`absolute inset-0 bg-black/55 ${isSheet ? '' : 'backdrop-blur-sm'}`}
        onClick={() => requestClose()}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        data-modal-panel
        role={effectiveSuspended ? undefined : 'dialog'}
        aria-modal={effectiveSuspended ? undefined : 'true'}
        aria-labelledby={effectiveSuspended ? undefined : titleId}
        aria-describedby={effectiveSuspended ? undefined : ariaDescribedBy}
        tabIndex={-1}
        style={isSheet ? { height: sheetHeight } : undefined}
        className={`ofx-modal-panel relative z-10 flex max-h-full w-full min-w-0 flex-col overflow-visible rounded-t-2xl border border-border bg-surface shadow-lg outline-none ${sizeClasses[size]} ${isSheet ? 'border-b-0' : 'sm:max-h-[calc(100dvh-2rem)] sm:rounded-2xl'}`}
        onClick={(event) => event.stopPropagation()}
      >
        <div
          data-modal-header
          className={`flex shrink-0 items-center justify-between gap-3 ${isSheet ? 'px-4 pb-0.5 pt-4' : 'border-b border-border px-4 py-3 sm:px-6 sm:py-4'}`}
        >
          {headerStart}
          <h3 id={titleId} className="min-w-0 flex-1 text-[17px] font-extrabold leading-snug tracking-tight">
            {title}
          </h3>
          {showCloseButton ? (
            <button
              type="button"
              onClick={(event) => requestClose(event.currentTarget)}
              disabled={preventClose || effectiveSuspended}
              aria-label="Cerrar"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-text-3 transition hover:bg-surface-2 hover:text-text focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-50 sm:h-8 sm:w-8"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          ) : null}
        </div>

        <div
          data-modal-body
          className={`ofx-scroll min-h-0 flex-1 overscroll-contain overflow-y-auto px-4 py-4 sm:px-6 sm:py-5 ${hasFooter ? '' : 'ofx-modal-body-no-footer'} ${bodyClassName}`}
        >
          {children}
        </div>

        {hasFooter ? (
          <div className="ofx-modal-footer shrink-0 border-t border-border px-4 pt-3 sm:px-6 sm:pb-4 sm:pt-4">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );

  return layer === 'global' && typeof document !== 'undefined'
    ? createPortal(modal, document.body)
    : modal;
};
