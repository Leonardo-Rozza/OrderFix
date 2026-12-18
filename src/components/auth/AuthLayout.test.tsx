import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { AuthLayout } from './AuthLayout';

describe('AuthLayout', () => {
  it('scopes the always-dark auth theme and renders the page content inside the sheet', () => {
    const { container } = render(<AuthLayout title="Ingresar" variant="split"><h1>Contenido</h1></AuthLayout>);
    expect(container.firstElementChild).toHaveClass('auth-a');
    expect(screen.getByRole('heading', { name: 'Contenido' }).closest('[data-auth-sheet]')).not.toBeNull();
  });

  it('shows the decorative exploded-view illustration and headline only in the split variant', () => {
    const { container } = render(<AuthLayout title="Ingresar" variant="split"><p>x</p></AuthLayout>);
    const illustration = container.querySelector('svg[data-auth-illustration]');
    expect(illustration).not.toBeNull();
    expect(illustration).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('Cada equipo, en su lugar.')).toBeInTheDocument();
  });

  it('omits the illustration and headline in the centered variant but keeps the brand mark', () => {
    const { container } = render(<AuthLayout title="Ingresar" variant="centered"><p>x</p></AuthLayout>);
    expect(container.querySelector('svg[data-auth-illustration]')).toBeNull();
    expect(screen.queryByText('Cada equipo, en su lugar.')).not.toBeInTheDocument();
    expect(screen.getByText('OrdenFix')).toBeInTheDocument();
  });

  describe('page chrome outside the layout', () => {
    afterEach(() => document.head.querySelector('meta[name="theme-color"]')?.remove());

    it('paints the whole page dark while mounted, so mobile browser bars never show the app background', () => {
      const { unmount } = render(<AuthLayout title="Ingresar" variant="centered"><p>x</p></AuthLayout>);
      expect(document.documentElement).toHaveClass('auth-page');
      unmount();
      expect(document.documentElement).not.toHaveClass('auth-page');
    });

    it('switches the browser theme color to the auth background and re-syncs it with the effective theme on leave', () => {
      const meta = document.createElement('meta');
      meta.name = 'theme-color';
      meta.content = '#0D9488';
      document.head.append(meta);
      const { unmount } = render(<AuthLayout title="Ingresar" variant="split"><p>x</p></AuthLayout>);
      expect(meta.content).toBe('#16171A');
      unmount();
      expect(meta.content).toBe('#F5F5F3');
    });
  });
});

describe('AuthLayout title', () => {
  it('sets the document title while mounted', () => {
    document.title = 'OrdenFix';
    const { unmount } = render(<AuthLayout title="Recuperar contraseña" variant="centered"><p>x</p></AuthLayout>);
    expect(document.title).toBe('Recuperar contraseña · OrdenFix');
    unmount();
    expect(document.title).toBe('OrdenFix');
  });
});

describe('AuthMark wordmark', () => {
  it('renders the readable name and uppercases it with CSS', () => {
    render(<AuthLayout title="Ingresar" variant="centered"><p>x</p></AuthLayout>);
    expect(screen.getByText('OrdenFix')).toHaveClass('uppercase');
  });
});
