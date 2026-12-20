import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { ReparacionesToolbar } from './ReparacionesToolbar';

const renderToolbar = (avisosPendientes?: number) => render(
  <MemoryRouter>
    <ReparacionesToolbar
      vista="list"
      onVista={vi.fn()}
      q=""
      onSearch={vi.fn()}
      sort={undefined}
      onSort={vi.fn()}
      onNueva={vi.fn()}
      avisosPendientes={avisosPendientes}
    />
  </MemoryRouter>,
);

describe('ReparacionesToolbar — por avisar', () => {
  it('links to the list with the pending count', () => {
    renderToolbar(3);

    const link = screen.getByRole('link', { name: /Por avisar/ });
    expect(link).toHaveAttribute('href', '/reparaciones/por-avisar');
    expect(link).toHaveTextContent('3');
  });

  it.each([[undefined], [0]])('keeps the entry but hides the count when it is %s', (cantidad) => {
    renderToolbar(cantidad);

    const link = screen.getByRole('link', { name: 'Por avisar' });
    expect(link).toHaveAttribute('href', '/reparaciones/por-avisar');
    expect(link).not.toHaveTextContent(/\d/);
  });
});
