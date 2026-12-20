import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { EmptyState } from './EmptyState';

describe('EmptyState', () => {
  it('keeps the title one step below the page headings and above the hint', () => {
    render(<EmptyState title="Todavía no hay nada" hint="Cuando haya algo, aparece acá." />);
    expect(screen.getByText('Todavía no hay nada')).toHaveClass('text-[14px]', 'font-bold');
    expect(screen.getByText('Todavía no hay nada')).not.toHaveClass('font-extrabold');
    expect(screen.getByText('Cuando haya algo, aparece acá.')).toHaveClass('text-[13px]');
  });
});
