import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';

const MARGIN = 8;
const GAP = 8;

export interface TooltipTrigger {
  'aria-describedby': string | undefined;
  onPointerEnter: (event: PointerEvent<HTMLElement>) => void;
  onPointerLeave: () => void;
  onPointerDown: () => void;
  onFocus: (event: FocusEvent<HTMLElement>) => void;
  onBlur: () => void;
}

/** A click or a tap also focuses the button; only the keyboard should open the tip on focus. */
const focusedByKeyboard = (element: HTMLElement) => {
  try {
    return element.matches(':focus-visible');
  } catch {
    return true;
  }
};

const Bubble = ({ id, trigger, children }: { id: string; trigger: HTMLElement; children: ReactNode }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null);

  // Fixed to the viewport and clamped to it, so a narrow column or the page edge never clips or scrolls it.
  useLayoutEffect(() => {
    const bubble = ref.current;
    if (!bubble) return;
    const anchor = trigger.getBoundingClientRect();
    const { width, height } = bubble.getBoundingClientRect();
    const above = anchor.top - height - GAP >= MARGIN;
    const left = Math.min(Math.max(MARGIN, anchor.right - width), window.innerWidth - width - MARGIN);
    setPlace({ left, top: above ? anchor.top - height - GAP : anchor.bottom + GAP });
  }, [trigger]);

  return createPortal(
    <div
      ref={ref}
      id={id}
      role="tooltip"
      style={{ left: place?.left ?? 0, top: place?.top ?? 0, visibility: place ? 'visible' : 'hidden' }}
      className="pointer-events-none fixed z-[120] w-max max-w-[min(260px,calc(100vw-16px))] rounded-lg border border-border-strong bg-surface px-3 py-2 text-[12px] leading-snug text-text shadow-lg"
    >
      {children}
    </div>,
    document.body,
  );
};

/**
 * Short explanation near a control: with the mouse after a moment, with the keyboard at once, and
 * never with touch (a tap has no hover; whatever the tip says must also be visible some other way).
 * The trigger gets the handlers through the render prop.
 */
export const Tooltip = ({
  content,
  children,
  delay = 250,
}: {
  content: ReactNode;
  children: (trigger: TooltipTrigger) => ReactElement;
  delay?: number;
}) => {
  const id = useId();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  // The mouse has to rest on the trigger for `delay` before the tip opens.
  const [resting, setResting] = useState<HTMLElement | null>(null);

  const hide = useCallback(() => {
    setResting(null);
    setAnchor(null);
  }, []);

  useEffect(() => {
    if (!resting) return;
    const timer = window.setTimeout(() => {
      setAnchor(resting);
      setResting(null);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [resting, delay]);

  useEffect(() => {
    if (!anchor) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') hide();
    };
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
    return () => {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', hide);
    };
  }, [anchor, hide]);

  const trigger: TooltipTrigger = {
    'aria-describedby': anchor ? id : undefined,
    onPointerEnter: (event) => {
      if (event.pointerType === 'touch' || event.pointerType === 'pen') return;
      setResting(event.currentTarget);
    },
    onPointerLeave: hide,
    onPointerDown: hide,
    onFocus: (event) => {
      if (!focusedByKeyboard(event.currentTarget)) return;
      setResting(null);
      setAnchor(event.currentTarget);
    },
    onBlur: hide,
  };

  return (
    <>
      {children(trigger)}
      {anchor && <Bubble id={id} trigger={anchor}>{content}</Bubble>}
    </>
  );
};
