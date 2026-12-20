import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { InfoPopover } from './InfoPopover';

const renderPopover = () => render(
  <div>
    <button type="button">Antes</button>
    <InfoPopover label="¿Qué incluye?" title="Qué cuenta Ganancias">
      Acá se cuentan los trabajos entregados.
    </InfoPopover>
    <p>Texto de afuera</p>
  </div>,
);

describe('InfoPopover', () => {
  it('starts closed and exposes its state on the trigger', () => {
    renderPopover();
    const trigger = screen.getByRole('button', { name: '¿Qué incluye?' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
  });

  it('opens on click with the same text, wired through aria-controls, and toggles closed', async () => {
    const user = userEvent.setup();
    renderPopover();
    const trigger = screen.getByRole('button', { name: '¿Qué incluye?' });

    await user.click(trigger);
    const panel = screen.getByRole('note', { name: 'Qué cuenta Ganancias' });
    expect(panel).toHaveTextContent('Acá se cuentan los trabajos entregados.');
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(trigger).toHaveAttribute('aria-controls', panel.id);

    await user.click(trigger);
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('opens from the keyboard', async () => {
    const user = userEvent.setup();
    renderPopover();
    await user.tab();
    await user.tab();
    expect(screen.getByRole('button', { name: '¿Qué incluye?' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('note')).toBeVisible();
  });

  it('closes with Escape and gives the focus back to the trigger', async () => {
    const user = userEvent.setup();
    renderPopover();
    const trigger = screen.getByRole('button', { name: '¿Qué incluye?' });
    await user.click(trigger);
    await user.click(screen.getByRole('button', { name: 'Antes' }));
    await user.click(trigger);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('closes when the click lands outside', async () => {
    const user = userEvent.setup();
    renderPopover();
    await user.click(screen.getByRole('button', { name: '¿Qué incluye?' }));
    await user.click(screen.getByText('Texto de afuera'));
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
  });

  it('stays open when the click lands inside the panel', async () => {
    const user = userEvent.setup();
    renderPopover();
    await user.click(screen.getByRole('button', { name: '¿Qué incluye?' }));
    await user.click(screen.getByText('Acá se cuentan los trabajos entregados.'));
    expect(screen.getByRole('note')).toBeVisible();
  });

  it('is clamped to the viewport width so it fits at 320px', async () => {
    const user = userEvent.setup();
    renderPopover();
    await user.click(screen.getByRole('button', { name: '¿Qué incluye?' }));
    expect(screen.getByRole('note').className).toContain('max-w-[calc(100vw-16px)]');
  });
});
