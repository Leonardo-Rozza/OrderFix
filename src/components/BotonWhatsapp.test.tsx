import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { BotonWhatsapp } from './BotonWhatsapp';

describe('BotonWhatsapp', () => {
  it('como enlace muestra el logo con la descripción abajo y abre otra pestaña', () => {
    render(<BotonWhatsapp href="https://wa.me/549111">Escribile al taller por WhatsApp</BotonWhatsapp>);
    const link = screen.getByRole('link', { name: 'Escribile al taller por WhatsApp' });
    expect(link).toHaveAttribute('href', 'https://wa.me/549111');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    // El logo es decorativo: el nombre lo da la descripción, que está dentro del mismo botón.
    expect(link.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('Escribile al taller por WhatsApp')).toBeVisible();
  });

  it('como botón avisa el toque, y apagado no hace nada', async () => {
    const onClick = vi.fn();
    const { rerender } = render(<BotonWhatsapp onClick={onClick}>Avisar por WhatsApp</BotonWhatsapp>);
    const boton = screen.getByRole('button', { name: 'Avisar por WhatsApp' });
    expect(boton).toHaveAttribute('type', 'button');
    await userEvent.click(screen.getByText('Avisar por WhatsApp'));
    expect(onClick).toHaveBeenCalledOnce();
    rerender(<BotonWhatsapp onClick={onClick} disabled>Avisar por WhatsApp</BotonWhatsapp>);
    await userEvent.click(boton);
    expect(onClick).toHaveBeenCalledOnce();
  });
});
