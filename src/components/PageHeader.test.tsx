import { createRef } from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { PageHeader } from './PageHeader';

const renderHeader = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe('PageHeader', () => {
  it('renders the page h1 with its description', () => {
    renderHeader(<PageHeader title="Tu cuenta" description="Tus datos." />);
    expect(screen.getByRole('heading', { level: 1, name: 'Tu cuenta' })).toBeVisible();
    expect(screen.getByText('Tus datos.')).toBeVisible();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
  it('uses the same display face as the section titles', () => {
    renderHeader(<PageHeader title="Tu cuenta" />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveClass('font-display', 'uppercase', 'text-[24px]', 'lg:text-[30px]');
  });
  it('offers the way back when the page has a parent', () => {
    renderHeader(<PageHeader title="Exportar datos" back={{ to: '/cuenta', label: 'Volver a Cuenta' }} />);
    expect(screen.getByRole('link', { name: 'Volver a Cuenta' })).toHaveAttribute('href', '/cuenta');
  });
  it('lets the page move the focus to its title only when it asks for it', () => {
    const ref = createRef<HTMLHeadingElement>();
    const { rerender } = renderHeader(<PageHeader title="Cierre" headingRef={ref} />);
    ref.current?.focus();
    expect(screen.getByRole('heading', { name: 'Cierre' })).toHaveFocus();
    rerender(<MemoryRouter><PageHeader title="Cierre" /></MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'Cierre' })).not.toHaveAttribute('tabindex');
  });
});
