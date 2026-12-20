import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const stubMotion = (reduce: boolean) =>
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: reduce && query.includes('reduce'), media: query }));

/** jsdom has no PointerEvent, and the hook tells a mouse from a finger by `pointerType`. */
class FakePointerEvent extends MouseEvent {
  readonly pointerType: string;
  constructor(type: string, init: PointerEventInit = {}) {
    super(type, init);
    this.pointerType = init.pointerType ?? '';
  }
}

/** A fresh copy of the modules: the rail is animated once per load of the app. */
const load = async () => {
  vi.resetModules();
  const { default: gsap } = await import('gsap');
  const { RielTaller } = await import('./components/RielTaller');
  const timeline = vi.spyOn(gsap, 'timeline');
  const renderRiel = (counts: Record<string, number>, isLoading = false) => {
    const ui = (loading: boolean) => (
      <MemoryRouter>
        <RielTaller counts={loading ? undefined : counts as never} total={loading ? undefined : 5} isLoading={loading} isError={false} onRetry={vi.fn()} />
      </MemoryRouter>
    );
    const view = render(ui(isLoading));
    return { ...view, finishLoading: () => view.rerender(ui(false)) };
  };
  return { gsap, timeline, renderRiel };
};
const tags = () => Array.from(document.querySelectorAll<HTMLElement>('[data-riel-tag]'));

describe('useRielMotion', () => {
  beforeEach(() => {
    vi.stubGlobal('PointerEvent', FakePointerEvent);
    stubMotion(false);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each([
    ['matchMedia is unavailable', () => vi.stubGlobal('matchMedia', undefined)],
    ['the user prefers reduced motion', () => stubMotion(true)],
  ])('does nothing when %s: the tags are already hanging', async (_case, arrange) => {
    arrange();
    const { timeline, renderRiel } = await load();
    renderRiel({ INGRESADO: 2 });
    fireEvent.pointerEnter(screen.getByTestId('riel-INGRESO').parentElement!, { pointerType: 'mouse' });

    expect(timeline).not.toHaveBeenCalled();
    tags().forEach((tag) => expect(tag.style.opacity).toBe(''));
  });

  it('waits for the numbers, hangs the tags and leaves no inline styles behind', async () => {
    const { timeline, renderRiel } = await load();
    const { finishLoading } = renderRiel({ INGRESADO: 2, EN_PROCESO: 1 }, true);
    expect(timeline).not.toHaveBeenCalled();

    finishLoading();
    expect(timeline).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('riel-INGRESO').querySelector<HTMLElement>('[data-riel-tag]')!.style.opacity).toBe('0');

    const entrance = timeline.mock.results[0].value as gsap.core.Timeline;
    expect(entrance.duration()).toBeLessThan(2.5);
    entrance.progress(1);
    tags().forEach((tag) => {
      expect(tag.style.opacity).toBe('');
      expect(tag.style.transform).toBe('');
    });
  });

  it('plays once per load of the app, not on every visit to Inicio', async () => {
    const { timeline, renderRiel } = await load();
    renderRiel({ INGRESADO: 2 }).unmount();
    renderRiel({ INGRESADO: 2 });
    expect(timeline).toHaveBeenCalledTimes(1);
  });

  it('the mouse makes a stage swing after the entrance; a touch does not', async () => {
    const { timeline, renderRiel } = await load();
    renderRiel({ INGRESADO: 2 });
    const etapa = screen.getByTestId('riel-INGRESO').parentElement!;

    fireEvent.pointerEnter(etapa, { pointerType: 'mouse' });
    expect(timeline).toHaveBeenCalledTimes(1);

    (timeline.mock.results[0].value as gsap.core.Timeline).progress(1);
    fireEvent.pointerEnter(etapa, { pointerType: 'touch' });
    expect(timeline).toHaveBeenCalledTimes(1);
    fireEvent.pointerEnter(etapa, { pointerType: 'mouse' });
    expect(timeline).toHaveBeenCalledTimes(2);
  });
});
