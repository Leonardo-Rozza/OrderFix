import { render } from '@testing-library/react';
import gsap from 'gsap';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthLayout } from './AuthLayout';

const fakeTimeline = () => {
  const tl = { from: vi.fn(), fromTo: vi.fn() };
  tl.from.mockReturnValue(tl);
  tl.fromTo.mockReturnValue(tl);
  return tl;
};
const animatedTargets = (tl: ReturnType<typeof fakeTimeline>): Element[] =>
  [...tl.from.mock.calls, ...tl.fromTo.mock.calls].flatMap(([target]) =>
    target instanceof Element ? [target] : Array.from(target as ArrayLike<Element>));
const stubMotion = (reduce: boolean) =>
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: reduce && query.includes('reduce'), media: query }));

describe('useAuthEntrance', () => {
  let timeline: ReturnType<typeof fakeTimeline>;
  beforeEach(() => {
    timeline = fakeTimeline();
    vi.spyOn(gsap, 'timeline').mockReturnValue(timeline as unknown as gsap.core.Timeline);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('does nothing when matchMedia is unavailable (jsdom, old browsers)', () => {
    vi.stubGlobal('matchMedia', undefined);
    render(<AuthLayout title="Prueba" variant="split"><p>x</p></AuthLayout>);
    expect(gsap.timeline).not.toHaveBeenCalled();
  });

  it('does nothing when the user prefers reduced motion', () => {
    stubMotion(true);
    render(<AuthLayout title="Prueba" variant="split"><p>x</p></AuthLayout>);
    expect(gsap.timeline).not.toHaveBeenCalled();
  });

  it('assembles the four phone layers, draws the leader lines and reveals the sheet', () => {
    stubMotion(false);
    const { container } = render(<AuthLayout title="Prueba" variant="split"><p>x</p><p>y</p></AuthLayout>);
    expect(gsap.timeline).toHaveBeenCalledTimes(1);
    const animated = animatedTargets(timeline);
    const layers = container.querySelectorAll('[data-auth-layer]');
    expect(layers).toHaveLength(4);
    layers.forEach((layer) => expect(animated).toContain(layer));
    expect(animated).toContain(container.querySelector('[data-auth-trace]'));
    expect(animated).toEqual(expect.arrayContaining(Array.from(container.querySelectorAll('[data-auth-sheet] > *'))));
  });

  it('reveals the sheet right away instead of waiting for the phone to assemble', () => {
    stubMotion(false);
    const { container } = render(<AuthLayout title="Prueba" variant="split"><p>x</p><p>y</p></AuthLayout>);
    const firstBlock = container.querySelector('[data-auth-sheet] > *');
    const sheetCall = timeline.from.mock.calls.find(([target]) => Array.from(target as ArrayLike<Element>).includes(firstBlock!));
    expect(sheetCall?.[2]).toBeLessThanOrEqual(0.15);
  });

  it('staggers the children of a single wrapper inside the sheet', () => {
    stubMotion(false);
    const { container } = render(<AuthLayout title="Prueba" variant="centered"><div><p>x</p><p>y</p></div></AuthLayout>);
    const animated = animatedTargets(timeline);
    expect(animated).toEqual(expect.arrayContaining(Array.from(container.querySelectorAll('[data-auth-sheet] > div > p'))));
  });

  it('skips the illustration tweens in the centered variant but still reveals the sheet', () => {
    stubMotion(false);
    const { container } = render(<AuthLayout title="Prueba" variant="centered"><p>x</p><p>y</p></AuthLayout>);
    const animated = animatedTargets(timeline);
    expect(animated).toEqual(expect.arrayContaining(Array.from(container.querySelectorAll('[data-auth-sheet] > *'))));
    expect(container.querySelector('[data-auth-layer]')).toBeNull();
  });
});
