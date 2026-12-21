import { render, waitFor } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useJourney } from './useJourney';
import { stubMotion } from '../../test/motion';

const trigger = vi.hoisted(() => ({ create: vi.fn(), kill: vi.fn(), refresh: vi.fn() }));
vi.mock('gsap/ScrollTrigger', () => ({
  ScrollTrigger: { create: trigger.create, refresh: trigger.refresh, register: () => undefined, name: 'ScrollTrigger' },
}));
vi.mock('gsap', async (original) => {
  const actual = await original<typeof import('gsap')>();
  const register = actual.default.registerPlugin.bind(actual.default);
  // The fake ScrollTrigger is not a real plugin; registering it is a no-op.
  actual.default.registerPlugin = (...plugins: object[]) =>
    register(...plugins.filter((p) => !('create' in p)));
  return actual;
});

const Probe = () => {
  const scope = useRef<HTMLElement>(null);
  useJourney(scope);
  return (
    <section ref={scope} data-testid="journey">
      <div data-journey-pin>
        <div data-journey-track><div data-journey-tag /></div>
        <ol><li data-journey-stage /><li data-journey-stage /></ol>
      </div>
    </section>
  );
};

const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

describe('useJourney', () => {
  beforeEach(() => {
    trigger.create.mockReset().mockReturnValue({ kill: trigger.kill });
    trigger.kill.mockReset();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('leaves the plain list alone with reduced motion', async () => {
    stubMotion({ reduce: true });
    const { getByTestId } = render(<Probe />);
    await settle();
    expect(trigger.create).not.toHaveBeenCalled();
    expect(getByTestId('journey')).not.toHaveAttribute('data-journey');
  });

  it('pins the section with scrub on a wide screen, and cleans up on unmount', async () => {
    stubMotion({ reduce: false });
    const { getByTestId, unmount } = render(<Probe />);
    await waitFor(() => expect(trigger.create).toHaveBeenCalledTimes(1));
    expect(trigger.create.mock.calls[0][0]).toMatchObject({ pin: expect.any(Element), scrub: true });
    expect(getByTestId('journey')).toHaveAttribute('data-journey', 'pinned');
    unmount();
    expect(trigger.kill).toHaveBeenCalledTimes(1);
  });
});
