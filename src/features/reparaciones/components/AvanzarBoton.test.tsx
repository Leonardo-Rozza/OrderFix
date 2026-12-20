import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { avanceHacia } from '../avance';
import { AvanzarBoton } from './AvanzarBoton';

const renderBoton = (props: Partial<React.ComponentProps<typeof AvanzarBoton>> = {}) => {
  const onAvanzar = vi.fn();
  const onPreview = vi.fn();
  const view = render(
    <AvanzarBoton
      avance={avanceHacia('EN_DIAGNOSTICO')}
      variante="tarjeta"
      orden="ORD-2026-0014"
      disabled={false}
      onAvanzar={onAvanzar}
      onPreview={onPreview}
      {...props}
    />,
  );
  return { ...view, onAvanzar, onPreview };
};

describe('AvanzarBoton', () => {
  it('shows the destination as visible text and names the repair for assistive tech', () => {
    renderBoton();

    const boton = screen.getByRole('button', { name: 'Pasar a En diagnóstico: ORD-2026-0014' });
    expect(boton).toHaveTextContent('Pasar a En diagnóstico');
  });

  it('without a repair number its name is the visible text', () => {
    renderBoton({ orden: undefined });
    expect(screen.getByRole('button', { name: 'Pasar a En diagnóstico' })).toBeVisible();
  });

  it('explains the destination to the keyboard: what it means and which stage it lands in', async () => {
    const user = userEvent.setup();
    renderBoton({ avance: avanceHacia('PRESUPUESTADO') });

    await user.tab();

    const tip = screen.getByRole('tooltip');
    expect(tip).toHaveTextContent('Se le pasó el precio al cliente; esperás su respuesta.');
    expect(tip).toHaveTextContent('Etapa: Aprobación');
    expect(screen.getByRole('button')).toHaveAccessibleDescription(/Etapa: Aprobación/);
  });

  it('marks its destination while it has the focus and clears it on blur and on click', async () => {
    const user = userEvent.setup();
    const { onPreview, onAvanzar } = renderBoton();

    await user.tab();
    expect(onPreview).toHaveBeenLastCalledWith('EN_DIAGNOSTICO');
    await user.tab();
    expect(onPreview).toHaveBeenLastCalledWith(null);

    await user.click(screen.getByRole('button'));
    expect(onPreview).toHaveBeenLastCalledWith(null);
    expect(onAvanzar).toHaveBeenCalledTimes(1);
  });

  it('clears the mark if the button disappears while it is pointed at', async () => {
    const user = userEvent.setup();
    const { onPreview, unmount } = renderBoton();
    await user.hover(screen.getByRole('button'));
    expect(onPreview).toHaveBeenLastCalledWith('EN_DIAGNOSTICO');

    unmount();
    expect(onPreview).toHaveBeenLastCalledWith(null);
  });

  it('does nothing while disabled', async () => {
    const user = userEvent.setup();
    const { onAvanzar } = renderBoton({ disabled: true });
    await user.click(screen.getByRole('button'));
    expect(onAvanzar).not.toHaveBeenCalled();
  });
});
