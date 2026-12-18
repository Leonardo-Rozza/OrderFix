import { render } from '@testing-library/react';
import gsap from 'gsap';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useLandingEntrance } from './useLandingEntrance';

const Probe = () => {
  const scope = useLandingEntrance();
  return (
    <div ref={scope}>
      <p data-landing-enter>one</p>
      <p data-landing-enter>two</p>
    </div>
  );
};
const stubMotion = (reduce: boolean) =>
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: reduce && query.includes('reduce'), media: query }));

describe('useLandingEntrance', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('does not animate with prefers-reduced-motion', () => {
    stubMotion(true);
    const from = vi.spyOn(gsap, 'from').mockReturnValue({} as gsap.core.Tween);
    render(<Probe />);
    expect(from).not.toHaveBeenCalled();
  });

  it('does not animate without matchMedia', () => {
    vi.stubGlobal('matchMedia', undefined);
    const from = vi.spyOn(gsap, 'from').mockReturnValue({} as gsap.core.Tween);
    render(<Probe />);
    expect(from).not.toHaveBeenCalled();
  });

  it('slides the marked blocks in but never touches opacity, so the prerendered text never blinks', () => {
    stubMotion(false);
    const from = vi.spyOn(gsap, 'from').mockReturnValue({} as gsap.core.Tween);
    render(<Probe />);
    expect(from).toHaveBeenCalledTimes(1);
    const [targets, vars] = from.mock.calls[0];
    expect(Array.from(targets as ArrayLike<Element>)).toHaveLength(2);
    expect(vars).not.toHaveProperty('opacity');
    expect(vars).not.toHaveProperty('autoAlpha');
    expect(vars).toMatchObject({ y: expect.any(Number), clearProps: 'transform' });
  });
});
