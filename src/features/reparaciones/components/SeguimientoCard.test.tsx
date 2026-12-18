import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SeguimientoCard } from './SeguimientoCard';

const mockClipboard = (writeText: (text: string) => Promise<void>) =>
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });

describe('SeguimientoCard', () => {
  afterEach(() => vi.restoreAllMocks());

  it('copies the public tracking link and confirms it', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    mockClipboard(writeText);
    render(<SeguimientoCard codigoSeguimiento="ABC123" tallerTelefono="1122334455" />);

    await userEvent.click(screen.getByRole('button', { name: 'Copiar link' }));

    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/seguimiento/ABC123`);
    expect(await screen.findByText('Link copiado')).toBeVisible();
  });

  it('says so when the browser refuses to copy', async () => {
    mockClipboard(vi.fn().mockRejectedValue(new Error('denied')));
    render(<SeguimientoCard codigoSeguimiento="ABC123" tallerTelefono="1122334455" />);

    await userEvent.click(screen.getByRole('button', { name: 'Copiar link' }));

    expect(await screen.findByText(/No se pudo copiar/)).toBeVisible();
  });

  it('warns that customers get no contact buttons when the workshop has no phone', () => {
    render(<SeguimientoCard codigoSeguimiento="ABC123" tallerTelefono={null} />);

    expect(screen.getByText(/taller no tiene teléfono cargado/)).toBeVisible();
  });

  it.each([undefined, '1122334455'])('shows no phone warning when the phone is %s', (tallerTelefono) => {
    render(<SeguimientoCard codigoSeguimiento="ABC123" tallerTelefono={tallerTelefono} />);

    expect(screen.queryByText(/taller no tiene teléfono cargado/)).not.toBeInTheDocument();
  });
});
