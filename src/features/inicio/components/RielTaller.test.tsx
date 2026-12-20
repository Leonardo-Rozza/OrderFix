import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { RielTaller } from './RielTaller';

const renderRiel = (counts: Record<string, number>, total: number) => render(
  <MemoryRouter>
    <RielTaller counts={counts as never} total={total} isLoading={false} isError={false} onRetry={vi.fn()} />
  </MemoryRouter>,
);
const etiquetas = (fase: string) => Array.from(screen.getByTestId(`riel-${fase}`).querySelectorAll<HTMLElement>('.riel-etiqueta'));
const color = (el: HTMLElement) => el.style.getPropertyValue('--color');

describe('RielTaller', () => {
  it('hangs one tag per device, coloured by its state and hidden from assistive tech', () => {
    renderRiel({ INGRESADO: 3, EN_PROCESO: 2, ESPERANDO_REPUESTO: 1 }, 6);

    expect(screen.getByTestId('riel-INGRESO')).toHaveAttribute('aria-hidden', 'true');
    expect(etiquetas('INGRESO')).toHaveLength(3);
    expect(etiquetas('DIAGNOSTICO')).toHaveLength(0);
    expect(etiquetas('EN_TRABAJO').map(color)).toEqual(['var(--st-proceso)', 'var(--st-proceso)', 'var(--st-esperando)']);
  });

  it('tells apart with an outline two states of a stage that share the colour', () => {
    renderRiel({ PRESUPUESTADO: 1, ESPERANDO_ADICIONAL: 1 }, 2);
    expect(etiquetas('APROBACION').map((el) => el.classList.contains('riel-hueca'))).toEqual([false, true]);
  });

  it('with many devices it scales the tags down but every state stays visible', () => {
    renderRiel({ EN_PROCESO: 310, ESPERANDO_REPUESTO: 100, NO_REPARABLE: 1 }, 411);

    const tags = etiquetas('EN_TRABAJO');
    expect(tags.length).toBeLessThanOrEqual(38);
    expect(new Set(tags.map(color)).size).toBe(3);
    const fase = screen.getByText('En trabajo').closest('.riel-fase') as HTMLElement;
    expect(within(fase).getByRole('definition')).toHaveTextContent('411');
  });

  it('names the states only where a stage mixes more than one', () => {
    renderRiel({ INGRESADO: 2, COMPLETADO: 2, LISTO_SIN_REPARAR: 1 }, 5);

    expect(screen.getByText('Completado')).toHaveTextContent('Completado 2');
    expect(screen.getByText('Listo sin reparar')).toHaveTextContent('Listo sin reparar 1');
    expect(screen.queryByText('Ingresado')).not.toBeInTheDocument();
  });

  it('closed repairs are a number without tags, and each stage opens its board', () => {
    renderRiel({ ENTREGADO: 1300 }, 1300);

    expect(screen.queryByTestId('riel-CERRADAS')).not.toBeInTheDocument();
    expect(screen.getAllByRole('term')).toHaveLength(6);
    expect(screen.getByRole('link', { name: 'En trabajo' })).toHaveAttribute('href', '/reparaciones?vista=board&etapa=EN_TRABAJO');
  });
});
