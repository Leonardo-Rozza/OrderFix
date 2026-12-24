import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Sugerencia } from '../utils/sugerencias';
import { SuggestionList } from './SuggestionList';

const LARGA: Sugerencia[] = Array.from({ length: 200 }, (_, index) => ({ label: `Modelo ${index + 1}` }));

const Lista = ({ options = LARGA, active = -1, value = '' }: { options?: Sugerencia[]; active?: number; value?: string }) => (
  <SuggestionList id="lista" label="Modelos" options={options} active={active} value={value} onActive={() => {}} onPick={() => {}} />
);

const opciones = () => screen.getAllByRole('option');

/** Cada tanda programa la siguiente. */
const completar = () => {
  for (let tanda = 0; tanda < 5; tanda += 1) act(() => { vi.runOnlyPendingTimers(); });
};

describe('SuggestionList con listas largas', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('dibuja primero lo que se ve y completa el resto sola', () => {
    render(<Lista />);
    expect(opciones().length).toBeLessThan(100);
    // Un lector de pantalla sabe cuántas hay aunque todavía falten.
    expect(opciones()[0]).toHaveAttribute('aria-setsize', '200');
    expect(opciones()[0]).toHaveAttribute('aria-posinset', '1');
    completar();
    expect(opciones()).toHaveLength(200);
  });

  it('la elegida y la resaltada están desde el principio', () => {
    const { rerender } = render(<Lista value="Modelo 150" />);
    expect(screen.getByRole('option', { name: 'Modelo 150' })).toHaveAttribute('aria-selected', 'true');
    rerender(<Lista active={180} />);
    expect(screen.getByRole('option', { name: 'Modelo 181' })).toBeInTheDocument();
  });

  it('al filtrar vuelve a empezar por lo que se ve', () => {
    const { rerender } = render(<Lista />);
    completar();
    rerender(<Lista options={LARGA.slice(10)} />);
    expect(opciones().length).toBeLessThan(100);
    expect(opciones()[0]).toHaveTextContent('Modelo 11');
  });
});
