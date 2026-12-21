import { render } from '@testing-library/react';
import { useRef } from 'react';
import gsap from 'gsap';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useCountUp } from './useCountUp';
import { stubMotion } from '../../test/motion';

const Probe = () => {
  const scope = useRef<HTMLDivElement>(null);
  useCountUp(scope);
  return <div ref={scope}><span data-count="11.9" data-decimals="1" data-prefix="+" data-suffix=" %">+11,9 %</span></div>;
};

let intersect: () => void;
const disconnect = vi.fn();
const stubObserver = () =>
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
      intersect = () => callback([{ isIntersecting: true }]);
    }
    observe() {}
    disconnect = disconnect;
  });

describe('useCountUp', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('keeps the final value and runs no GSAP with reduced motion', () => {
    stubMotion({ reduce: true });
    stubObserver();
    const to = vi.spyOn(gsap, 'to');
    const { container } = render(<Probe />);
    expect(to).not.toHaveBeenCalled();
    expect(container).toHaveTextContent('+11,9 %');
  });

  it('counts up once when it enters view', () => {
    stubMotion({ reduce: false });
    stubObserver();
    const to = vi.spyOn(gsap, 'to').mockReturnValue({ kill: () => undefined } as unknown as gsap.core.Tween);
    const { container } = render(<Probe />);
    expect(to).not.toHaveBeenCalled();
    intersect();
    expect(to).toHaveBeenCalledTimes(1);
    expect(disconnect).toHaveBeenCalled();
    const [state, vars] = to.mock.calls[0] as unknown as [{ value: number }, { onUpdate: () => void }];
    state.value = 5.25;
    vars.onUpdate();
    expect(container).toHaveTextContent('+5,3 %');
  });
});
