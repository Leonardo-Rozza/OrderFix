import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { CobrosSection } from './CobrosSection';
import type { CobrosReparacion } from '../../../types';

const cobros: CobrosReparacion = {
  total: 5000, cobrado: 2000, saldo: 3000, excedente: 0, requiereRevision: false, pagado: false,
  cobros: [{
    id: 4, reparacionId: 7, monto: 2000, metodo: 'EFECTIVO', fecha: '2026-12-10', estado: 'ACTIVO',
    referencia: null, observaciones: null, anuladoAt: null, anuladoPorNombre: null, motivoAnulacion: null,
  }],
};

const render = (soloLectura: boolean, isAdmin = true) => {
  const onRegistrar = vi.fn();
  const onAnular = vi.fn();
  renderWithProviders(
    <CobrosSection
      reparacionId={7} cobros={cobros} pending={false} error={false} success isAdmin={isAdmin}
      soloLectura={soloLectura} onRetry={vi.fn()} onRegistrar={onRegistrar} onAnular={onAnular}
    />,
  );
  return { onRegistrar, onAnular };
};

describe('CobrosSection sin PRO', () => {
  it('deja ver los cobros y el resumen digital, pero registrar y anular explican el motivo', async () => {
    const user = userEvent.setup();
    const { onRegistrar, onAnular } = render(true);
    const motivo = /Solo lectura: activá PRO para editar\./;

    expect(screen.getByRole('link', { name: 'Resumen digital' })).toHaveAttribute('href', '/reparaciones/7/resumen');
    const registrar = screen.getByRole('button', { name: 'Registrar cobro' });
    expect(registrar).toHaveAttribute('aria-disabled', 'true');
    expect(registrar).toHaveAccessibleDescription(motivo);
    const anular = screen.getByRole('button', { name: /Anular cobro/ });
    expect(anular).toHaveAttribute('aria-disabled', 'true');

    await user.click(registrar);
    await user.click(anular);
    expect(onRegistrar).not.toHaveBeenCalled();
    expect(onAnular).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent(motivo);
  });

  it('al empleado le suma el pedido al titular', () => {
    render(true, false);
    expect(screen.getByRole('button', { name: 'Registrar cobro' })).toHaveAccessibleDescription('Solo lectura: pedile al titular que active PRO.');
  });

  it('con PRO sigue registrando', async () => {
    const { onRegistrar } = render(false);
    await userEvent.click(screen.getByRole('button', { name: 'Registrar cobro' }));
    expect(onRegistrar).toHaveBeenCalledTimes(1);
  });
});
