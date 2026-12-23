import { useCallback, useLayoutEffect, useState, type CSSProperties, type RefObject } from 'react';

interface PopoverPosition {
  direction: 'up' | 'down';
  left: number;
  maxHeight: number;
  top: number;
  width: number;
}

const POPOVER_GAP = 6;
const VIEWPORT_MARGIN = 8;
const IDEAL_POPOVER_HEIGHT = 320;
const MIN_COMFORTABLE_HEIGHT = 176;

/**
 * Ubica un desplegable `fixed` pegado a su campo, arriba o abajo según el lugar libre, y lo sigue mientras
 * está abierto. Usa el viewport visual para no quedar tapado por el teclado del celular.
 */
export const useAnchoredPopover = (open: boolean, anchorRef: RefObject<HTMLElement | null>) => {
  const [position, setPosition] = useState<PopoverPosition>({
    direction: 'down',
    left: 0,
    maxHeight: IDEAL_POPOVER_HEIGHT,
    top: 0,
    width: 0,
  });

  const updatePosition = useCallback(() => {
    const anchor = anchorRef.current;
    if (!anchor) return;

    const rect = anchor.getBoundingClientRect();
    const visualViewport = window.visualViewport;
    const viewportTop = visualViewport?.offsetTop ?? 0;
    const viewportLeft = visualViewport?.offsetLeft ?? 0;
    const viewportHeight = visualViewport?.height ?? window.innerHeight;
    const viewportWidth = visualViewport?.width ?? window.innerWidth;
    const viewportBottom = viewportTop + viewportHeight;
    const viewportRight = viewportLeft + viewportWidth;

    const spaceBelow = Math.max(0, viewportBottom - rect.bottom - POPOVER_GAP - VIEWPORT_MARGIN);
    const spaceAbove = Math.max(0, rect.top - viewportTop - POPOVER_GAP - VIEWPORT_MARGIN);
    const direction =
      spaceBelow >= MIN_COMFORTABLE_HEIGHT || spaceBelow >= spaceAbove ? ('down' as const) : ('up' as const);
    const availableHeight = direction === 'down' ? spaceBelow : spaceAbove;
    const width = Math.max(0, Math.min(rect.width, viewportWidth - VIEWPORT_MARGIN * 2));
    const left = Math.min(
      Math.max(rect.left, viewportLeft + VIEWPORT_MARGIN),
      Math.max(viewportLeft + VIEWPORT_MARGIN, viewportRight - width - VIEWPORT_MARGIN),
    );

    setPosition({
      direction,
      left,
      maxHeight: Math.min(IDEAL_POPOVER_HEIGHT, availableHeight),
      top: direction === 'down' ? rect.bottom + POPOVER_GAP : rect.top - POPOVER_GAP,
      width,
    });
  }, [anchorRef]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();

    const visualViewport = window.visualViewport;
    const resizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(updatePosition);
    if (anchorRef.current) resizeObserver?.observe(anchorRef.current);

    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    visualViewport?.addEventListener('resize', updatePosition);
    visualViewport?.addEventListener('scroll', updatePosition);
    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      visualViewport?.removeEventListener('resize', updatePosition);
      visualViewport?.removeEventListener('scroll', updatePosition);
    };
  }, [anchorRef, open, updatePosition]);

  const style: CSSProperties = {
    left: position.left,
    maxHeight: position.maxHeight,
    top: position.top,
    width: position.width,
    transform: position.direction === 'up' ? 'translateY(-100%)' : undefined,
  };

  return { style, direction: position.direction };
};
