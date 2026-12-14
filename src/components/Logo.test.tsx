import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Logo } from './Logo';
import { AuthMark } from './auth/AuthMark';

const mark = (container: HTMLElement) => container.querySelector('svg[data-brand-mark]');

describe('Logo', () => {
  it('renders the shared wrench mark and the display wordmark', () => {
    const { container } = render(<Logo />);
    expect(mark(container)).toBeInTheDocument();
    const word = screen.getByText('ORDENFIX');
    expect(word).toHaveClass('font-display');
    expect(word).toHaveClass('tracking-[0.08em]');
  });

  it('honours size and withText=false', () => {
    const { container } = render(<Logo size={30} withText={false} />);
    expect(mark(container)).toHaveAttribute('width', '30');
    expect(screen.queryByText('ORDENFIX')).not.toBeInTheDocument();
  });

  it('keeps the brand orange tile regardless of theme tokens', () => {
    const { container } = render(<Logo />);
    expect(mark(container)?.querySelector('rect')).toHaveAttribute('fill', '#FF6A1A');
  });

  it('uses the same mark art as AuthMark', () => {
    const logo = mark(render(<Logo />).container)!;
    const auth = mark(render(<AuthMark />).container)!;
    expect(auth.innerHTML).toBe(logo.innerHTML);
  });
});
