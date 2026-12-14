import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { DashboardRepairSummary } from './DashboardRepairSummary';

const renderSummary = (counts: Record<string, number>, total: number) => render(
  <MemoryRouter>
    <DashboardRepairSummary counts={counts} total={total} isLoading={false} isError={false} onRetry={vi.fn()} />
  </MemoryRouter>,
);

describe('DashboardRepairSummary stage bar', () => {
  it('draws one segment per phase with a count, sized by that count, hidden from assistive tech', () => {
    renderSummary({ INGRESADO: 5, EN_DIAGNOSTICO: 0, PRESUPUESTADO: 1, ESPERANDO_ADICIONAL: 2, EN_PROCESO: 6, COMPLETADO: 3, LISTO_SIN_REPARAR: 1 }, 18);

    const bar = screen.getByTestId('stage-bar');
    expect(bar).toHaveAttribute('aria-hidden', 'true');
    const segments = Array.from(bar.children) as HTMLElement[];
    expect(segments.map((s) => s.style.flexGrow)).toEqual(['5', '3', '6', '4']);
    expect(segments.every((s) => s.style.background.includes('var(--st-'))).toBe(true);
  });

  it('shows an empty track when there are no repairs and keeps the dl, total and toggle', () => {
    renderSummary({}, 0);

    expect(screen.getByTestId('stage-bar').children).toHaveLength(0);
    const panel = screen.getByRole('region', { name: 'Reparaciones por estado' });
    expect(within(panel).getAllByRole('term')).toHaveLength(6);
    expect(within(panel).getByText('Total reparaciones')).toBeVisible();
    expect(within(panel).getByRole('button', { name: 'Ver todos los estados' })).toHaveAttribute('aria-expanded', 'false');
    expect(within(panel).queryAllByRole('link')).toHaveLength(0);
  });
});
