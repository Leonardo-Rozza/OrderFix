import { useCallback, useEffect, useRef, type PointerEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { prefetchSection } from '../router/prefetch';

/** Pausa del mouse sobre un link antes de pedir la sección: un barrido no debe disparar requests. */
export const HOVER_INTENT_MS = 80;

/**
 * Handlers de intención para un link del menú: mouse con una pausa corta,
 * foco y toque/click de inmediato. Sólo hay un destino pendiente a la vez.
 */
export const useSectionPrefetch = () => {
  const client = useQueryClient();
  const timer = useRef<number | undefined>(undefined);

  const cancel = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
  }, []);
  useEffect(() => cancel, [cancel]);

  return useCallback((path: string) => {
    const now = () => {
      cancel();
      prefetchSection(client, path);
    };
    return {
      onPointerEnter: (event: PointerEvent) => {
        if (event.pointerType !== 'mouse') return;
        cancel();
        timer.current = window.setTimeout(now, HOVER_INTENT_MS);
      },
      onPointerLeave: cancel,
      onFocus: now,
      onPointerDown: now,
      onTouchStart: now,
    };
  }, [cancel, client]);
};
