import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, NavLink } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { prefetchSection } from '../router/prefetch';
import { HOVER_INTENT_MS, useSectionPrefetch } from './useSectionPrefetch';

vi.mock('../router/prefetch', () => ({ prefetchSection: vi.fn() }));

const Links = () => {
  const handlers = useSectionPrefetch();
  return (
    <nav>
      <NavLink to="/clientes" {...handlers('/clientes')}>Clientes</NavLink>
      <NavLink to="/equipos" {...handlers('/equipos')}>Equipos</NavLink>
    </nav>
  );
};

const client = new QueryClient();
const mount = () => render(
  <QueryClientProvider client={client}>
    <MemoryRouter><Links /></MemoryRouter>
  </QueryClientProvider>,
);
// Con timers falsos user-event se cuelga y jsdom no trae PointerEvent: React deriva
// enter/leave de pointerover/pointerout, que se disparan a mano con su pointerType.
const pointer = (type: 'pointerover' | 'pointerout', element: HTMLElement, pointerType = 'mouse') => {
  const event = new MouseEvent(type, { bubbles: true });
  Object.defineProperty(event, 'pointerType', { value: pointerType });
  act(() => { element.dispatchEvent(event); });
};
const mouseEnter = (element: HTMLElement) => pointer('pointerover', element);
const mouseLeave = (element: HTMLElement) => pointer('pointerout', element);

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('useSectionPrefetch', () => {
  it('el mouse pide la sección tras una pausa de intención, no antes', () => {
    mount();

    mouseEnter(screen.getByRole('link', { name: 'Clientes' }));
    act(() => { vi.advanceTimersByTime(HOVER_INTENT_MS - 1); });
    expect(prefetchSection).not.toHaveBeenCalled();

    act(() => { vi.advanceTimersByTime(1); });
    expect(prefetchSection).toHaveBeenCalledTimes(1);
    expect(prefetchSection).toHaveBeenCalledWith(client, '/clientes');
  });

  it('un barrido del mouse por el menú no dispara nada', () => {
    mount();
    const clientes = screen.getByRole('link', { name: 'Clientes' });
    const equipos = screen.getByRole('link', { name: 'Equipos' });

    mouseEnter(clientes);
    act(() => { vi.advanceTimersByTime(30); });
    mouseLeave(clientes);
    mouseEnter(equipos);
    act(() => { vi.advanceTimersByTime(30); });
    mouseLeave(equipos);
    act(() => { vi.advanceTimersByTime(500); });

    expect(prefetchSection).not.toHaveBeenCalled();
  });

  it('el foco pide la sección de inmediato', () => {
    mount();
    act(() => screen.getByRole('link', { name: 'Clientes' }).focus());
    expect(prefetchSection).toHaveBeenCalledWith(client, '/clientes');
  });

  it('pointerdown y touchstart piden la sección de inmediato y cancelan la espera del hover', () => {
    mount();
    const clientes = screen.getByRole('link', { name: 'Clientes' });

    mouseEnter(clientes);
    fireEvent.pointerDown(clientes);
    expect(prefetchSection).toHaveBeenCalledTimes(1);
    act(() => { vi.advanceTimersByTime(500); });
    expect(prefetchSection).toHaveBeenCalledTimes(1);

    fireEvent.touchStart(screen.getByRole('link', { name: 'Equipos' }));
    expect(prefetchSection).toHaveBeenLastCalledWith(client, '/equipos');
  });

  it('un puntero táctil no usa el hover', () => {
    mount();
    const clientes = screen.getByRole('link', { name: 'Clientes' });
    pointer('pointerover', clientes, 'touch');
    act(() => { vi.advanceTimersByTime(500); });
    expect(prefetchSection).not.toHaveBeenCalled();
  });

  it('al desmontar se cancela la espera pendiente', () => {
    const { unmount } = mount();
    mouseEnter(screen.getByRole('link', { name: 'Clientes' }));
    unmount();
    act(() => { vi.advanceTimersByTime(500); });
    expect(prefetchSection).not.toHaveBeenCalled();
  });
});
