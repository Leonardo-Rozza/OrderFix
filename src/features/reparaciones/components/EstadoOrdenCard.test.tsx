import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Aviso } from '../types';
import { EstadoOrdenCard } from './EstadoOrdenCard';

const renderCard = (clienteTelefono: string | null, extra: Partial<React.ComponentProps<typeof EstadoOrdenCard>> = {}) =>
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
      {...extra}
    />,
  );

describe('EstadoOrdenCard — avisar al cliente', () => {
  it('explains in visible text why it is disabled when the customer has no phone', () => {
    renderCard(null);

    const button = screen.getByRole('button', { name: 'Avisar por WhatsApp' });
    expect(button).toBeDisabled();
    expect(screen.getByText(/no tiene teléfono cargado/)).toBeVisible();
    expect(button).toHaveAccessibleDescription(/no tiene teléfono cargado/);
  });

  it('shows no reason when the customer can be notified', () => {
    renderCard('1122334455');

    expect(screen.getByRole('button', { name: 'Avisar por WhatsApp' })).toBeEnabled();
    expect(screen.queryByText(/no tiene teléfono cargado/)).not.toBeInTheDocument();
  });
});

const aviso = (parcial: Partial<Aviso> = {}): Aviso => ({
  id: 5,
  estado: 'COMPLETADO',
  canal: 'WHATSAPP',
  fecha: '2026-12-19T14:30:00',
  usuario: 'Juan Pérez',
  ...parcial,
});

describe('EstadoOrdenCard — último aviso', () => {
  it('shows nothing when there is no notice, or the backend does not send the field', () => {
    const { rerender } = renderCard('1122334455', { ultimoAviso: null });
    expect(screen.queryByText(/Avisado/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Deshacer aviso' })).not.toBeInTheDocument();
    rerender(<EstadoOrdenCard descripcion="x" conTransiciones siguiente={null} pending={false} clienteTelefono="1" onAvanzar={vi.fn()} onCambiar={vi.fn()} onAvisar={vi.fn()} />);
    expect(screen.queryByText(/Avisado/)).not.toBeInTheDocument();
  });

  it.each([
    ['WHATSAPP', 'Avisado por WhatsApp el 19/12 a las 14:30 · Juan Pérez'],
    ['MANUAL', 'Avisado el 19/12 a las 14:30 · Juan Pérez'],
  ] as const)('shows %s with when and by whom, and lets it be undone', async (canal, texto) => {
    const onDeshacer = vi.fn();
    renderCard('1122334455', { ultimoAviso: aviso({ canal }), onDeshacerAviso: onDeshacer });

    expect(screen.getByText(texto)).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Deshacer aviso' }));
    expect(onDeshacer).toHaveBeenCalledWith(5);
  });

  it('an email notice has no undo', () => {
    renderCard('1122334455', { ultimoAviso: aviso({ canal: 'EMAIL', usuario: null }) });

    expect(screen.getByText('Avisado por email el 19/12 a las 14:30')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Deshacer aviso' })).not.toBeInTheDocument();
  });

  it('says the message may not have gone out right after opening WhatsApp', () => {
    renderCard('1122334455', { ultimoAviso: aviso(), avisoReciente: true });
    expect(screen.getByText('Si no mandaste el mensaje, deshacelo.')).toBeVisible();
  });

  it('does not repeat that note on an old notice', () => {
    renderCard('1122334455', { ultimoAviso: aviso() });
    expect(screen.queryByText('Si no mandaste el mensaje, deshacelo.')).not.toBeInTheDocument();
  });

  it('blocks the notice button while recording so it cannot be sent twice', () => {
    renderCard('1122334455', { avisando: true });
    const boton = screen.getByRole('button', { name: 'Avisar por WhatsApp' });
    expect(boton).toBeDisabled();
    expect(boton).toHaveAttribute('aria-busy', 'true');
  });

  it('disables undo while it runs', () => {
    renderCard('1122334455', { ultimoAviso: aviso(), deshaciendo: true, onDeshacerAviso: vi.fn() });
    expect(screen.getByRole('button', { name: 'Deshacer aviso' })).toBeDisabled();
  });
});

describe('EstadoOrdenCard — avanzar', () => {
  it('uses the same name as the board: where it goes, not "Marcar como"', () => {
    renderCard('1122334455', { siguiente: 'COMPLETADO' });
    expect(screen.getByRole('button', { name: 'Pasar a Completado' })).toBeVisible();
  });

  it('delivering is "Entregar equipo"', async () => {
    const user = userEvent.setup();
    const onAvanzar = vi.fn();
    renderCard('1122334455', { siguiente: 'ENTREGADO', onAvanzar });
    await user.click(screen.getByRole('button', { name: 'Entregar equipo' }));
    expect(onAvanzar).toHaveBeenCalledWith('ENTREGADO');
  });
});
