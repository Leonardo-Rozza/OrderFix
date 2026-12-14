import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AuthLayout } from './AuthLayout';

describe('AuthLayout', () => {
  it('scopes the always-dark auth theme and renders the page content inside the sheet', () => {
    const { container } = render(<AuthLayout variant="split"><h1>Contenido</h1></AuthLayout>);
    expect(container.firstElementChild).toHaveClass('auth-a');
    expect(screen.getByRole('heading', { name: 'Contenido' }).closest('[data-auth-sheet]')).not.toBeNull();
  });

  it('shows the decorative exploded-view illustration and headline only in the split variant', () => {
    const { container } = render(<AuthLayout variant="split"><p>x</p></AuthLayout>);
    const illustration = container.querySelector('svg[data-auth-illustration]');
    expect(illustration).not.toBeNull();
    expect(illustration).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('Cada equipo, en su lugar.')).toBeInTheDocument();
  });

  it('omits the illustration and headline in the centered variant but keeps the brand mark', () => {
    const { container } = render(<AuthLayout variant="centered"><p>x</p></AuthLayout>);
    expect(container.querySelector('svg[data-auth-illustration]')).toBeNull();
    expect(screen.queryByText('Cada equipo, en su lugar.')).not.toBeInTheDocument();
    expect(screen.getByText('ORDENFIX')).toBeInTheDocument();
  });
});
