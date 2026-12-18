import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { EstadoOrdenCard } from './EstadoOrdenCard';

const renderCard = (clienteTelefono: string | null) =>
  render(
    <EstadoOrdenCard
      descripcion="Se está reparando."
      conTransiciones
      siguiente={null}
      pending={false}
      clienteTelefono={clienteTelefono}
      onAvanzar={vi.fn()}
      onCambiar={vi.fn()}
      onAvisar={vi.fn()}
    />,
  );

describe('EstadoOrdenCard — avisar al cliente', () => {
  it('explains in visible text why it is disabled when the customer has no phone', () => {
    renderCard(null);

    const button = screen.getByRole('button', { name: 'Avisar al cliente' });
    expect(button).toBeDisabled();
    expect(screen.getByText(/no tiene teléfono cargado/)).toBeVisible();
    expect(button).toHaveAccessibleDescription(/no tiene teléfono cargado/);
  });

  it('shows no reason when the customer can be notified', () => {
    renderCard('1122334455');

    expect(screen.getByRole('button', { name: 'Avisar al cliente' })).toBeEnabled();
    expect(screen.queryByText(/no tiene teléfono cargado/)).not.toBeInTheDocument();
  });
});
