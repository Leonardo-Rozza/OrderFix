import { useId, useRef, useState, type ReactNode } from 'react';
import {
  autoUpdate, flip, FloatingPortal, offset, shift, useClick, useDismiss, useFloating, useInteractions, useMergeRefs,
} from '@floating-ui/react';

interface Props {
  /** Visible text of the trigger, e.g. "¿Qué incluye?". */
  label: string;
  /** Heading of the panel; it also names it for screen readers. */
  title: string;
  children: ReactNode;
}

/**
 * Small "what does this include?" control: a button that opens a short explanation next to it.
 * Click or tap toggles; Escape and an outside click close it and the focus goes back to the button.
 */
export const InfoPopover = ({ label, title, children }: Props) => {
  const panelId = useId();
  const titleId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const { refs, floatingStyles, context } = useFloating({
    open,
    onOpenChange: setOpen,
    placement: 'bottom-start',
    strategy: 'fixed',
    whileElementsMounted: autoUpdate,
    // The panel never leaves the screen: it flips when there is no room below and slides back inside the sides.
    middleware: [offset(8), flip({ padding: 8 }), shift({ padding: 8 })],
  });
  const { getReferenceProps, getFloatingProps } = useInteractions([
    useClick(context),
    useDismiss(context, { escapeKey: true, outsidePress: true }),
  ]);
  const mergedTriggerRef = useMergeRefs([triggerRef, refs.setReference]);

  return (
    <>
      <button
        {...getReferenceProps()}
        ref={mergedTriggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        className="inline-flex min-h-11 touch-manipulation items-center gap-1.5 rounded-md px-2.5 text-[13px] font-bold text-text-2 transition hover:bg-surface-2 hover:text-text focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] aria-expanded:bg-surface-2 aria-expanded:text-text"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v5M12 8h.01" />
        </svg>
        {label}
      </button>
      {open && (
        <FloatingPortal>
          <div
            {...getFloatingProps()}
            // Floating UI exposes a callback ref here; this does not read ref.current.
            // eslint-disable-next-line react-hooks/refs
            ref={refs.setFloating}
            id={panelId}
            role="note"
            aria-labelledby={titleId}
            style={floatingStyles}
            onKeyDown={(event) => {
              if (event.key !== 'Escape') return;
              event.stopPropagation();
              setOpen(false);
              triggerRef.current?.focus();
            }}
            className="z-[120] w-80 max-w-[calc(100vw-16px)] rounded-xl border border-border-strong bg-surface p-4 text-[13px] leading-relaxed text-text-2 shadow-lg"
          >
            <h2 id={titleId} className="text-[13.5px] font-extrabold text-text">{title}</h2>
            <p className="mt-1">{children}</p>
          </div>
        </FloatingPortal>
      )}
    </>
  );
};
