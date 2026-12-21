import { render } from '@testing-library/react';
import { useRef } from 'react';
import gsap from 'gsap';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useTagDrop } from './useTagDrop';
import { stubMotion } from '../../test/motion';

const Probe = () => {
  const scope = useRef<HTMLDivElement>(null);
  useTagDrop(scope);
  return (
    <div ref={scope}>
      <span data-drop-tag />
      <span data-drop-tag />
    </div>
  );
};

const spyFrom = () => vi.spyOn(gsap, 'from').mockReturnValue({} as gsap.core.Tween);

describe('useTagDrop', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('runs no GSAP with prefers-reduced-motion', () => {
    stubMotion({ reduce: true });
    const from = spyFrom();
    render(<Probe />);
    expect(from).not.toHaveBeenCalled();
  });

  it('runs nothing without matchMedia', () => {
    vi.stubGlobal('matchMedia', undefined);
    const from = spyFrom();
    render(<Probe />);
    expect(from).not.toHaveBeenCalled();
  });

  it('drops and swings the tags without ever touching opacity', () => {
    stubMotion({ reduce: false });
    const from = spyFrom();
    render(<Probe />);
    const [targets, vars] = from.mock.calls[0];
    expect(Array.from(targets as ArrayLike<Element>)).toHaveLength(2);
    expect(vars).toMatchObject({ y: expect.any(Number), clearProps: 'transform' });
    expect(vars).not.toHaveProperty('opacity');
    expect(vars).not.toHaveProperty('autoAlpha');
  });
});
