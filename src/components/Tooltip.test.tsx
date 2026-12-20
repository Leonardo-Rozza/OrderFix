import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Tooltip } from './Tooltip';

const renderTip = () =>
  render(
    <div style={{ overflow: 'hidden' }}>
      <Tooltip content={<p>Se está revisando.</p>}>
        {(trigger) => <button type="button" {...trigger}>Pasar</button>}
      </Tooltip>
    </div>,
  );

const hover = (el: Element, pointerType = 'mouse') => {
  const event = new MouseEvent('pointerover', { bubbles: true });
  Object.defineProperty(event, 'pointerType', { value: pointerType });
  fireEvent(el, event);
  const enter = new MouseEvent('pointerenter', { bubbles: false });
  Object.defineProperty(enter, 'pointerType', { value: pointerType });
  fireEvent(el, enter);
};

describe('Tooltip', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('shows after a short delay when the mouse rests on the trigger', () => {
    renderTip();
    hover(screen.getByRole('button'));
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    act(() => { vi.advanceTimersByTime(260); });
    expect(screen.getByRole('tooltip')).toHaveTextContent('Se está revisando.');
    expect(screen.getByRole('button')).toHaveAccessibleDescription('Se está revisando.');
  });

  it('does not show if the mouse leaves before the delay', () => {
    renderTip();
    hover(screen.getByRole('button'));
    fireEvent.pointerLeave(screen.getByRole('button'));
    act(() => { vi.advanceTimersByTime(500); });
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('is never shown for touch', () => {
    renderTip();
    hover(screen.getByRole('button'), 'touch');
    act(() => { vi.advanceTimersByTime(500); });
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('shows at once on keyboard focus and hides on blur', async () => {
    vi.useRealTimers();
    const user = userEvent.setup();
    renderTip();
    await user.tab();
    expect(screen.getByRole('tooltip')).toBeVisible();
    await user.tab();
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('Escape hides it', async () => {
    vi.useRealTimers();
    const user = userEvent.setup();
    renderTip();
    await user.tab();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('is not clipped by an overflow ancestor: it lives in the body', () => {
    renderTip();
    hover(screen.getByRole('button'));
    act(() => { vi.advanceTimersByTime(260); });
    expect(screen.getByRole('tooltip').closest('[style*="overflow"]')).toBeNull();
    expect(screen.getByRole('tooltip').parentElement).toBe(document.body);
  });

  it('a mouse click on the trigger hides it and leaves nothing behind on unmount', () => {
    const { unmount } = renderTip();
    hover(screen.getByRole('button'));
    act(() => { vi.advanceTimersByTime(260); });
    fireEvent.pointerDown(screen.getByRole('button'));
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    hover(screen.getByRole('button'));
    unmount();
    act(() => { vi.advanceTimersByTime(500); });
    expect(document.body.querySelector('[role="tooltip"]')).toBeNull();
  });
});
