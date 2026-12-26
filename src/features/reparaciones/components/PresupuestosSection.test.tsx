import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Presupuesto } from '../../../types';
import { PresupuestosSection } from './PresupuestosSection';

const budget = (over: Partial<Presupuesto>): Presupuesto => ({
  id: 1, reparacionId: 7, estado: 'PENDIENTE', tipo: 'ORIGINAL', items: [], total: 10000,
  manoDeObraTotal: 10000, repuestosTotal: 0, validezDias: 7, validoHasta: '2999-01-01', vencido: false,
  observaciones: null, fechaRespuesta: null, createdAt: '2026-08-01T00:00:00', ...over,
});

const renderSection = (presupuestos: Presupuesto[], onResponder = vi.fn()) => {
  render(
    <PresupuestosSection
      presupuestos={presupuestos}
      pending={false}
      error={false}
      success
      editable
      responderPending={false}
      represupuestarPending={false}
      onRetry={vi.fn()}
      onNuevo={vi.fn()}
      onResponder={onResponder}
      onRepresupuestar={vi.fn()}
    />,
  );
  return onResponder;
};

describe('PresupuestosSection — sin desglose', () => {
  it('muestra el total y no una línea inventada', () => {
    renderSection([budget({ total: 50000, manoDeObraTotal: 0, items: [
      { descripcion: 'Precio total', cantidad: 1, precioUnitario: 50000, tipoItem: 'SIN_DESGLOSE', calidad: null },
    ] })]);
    expect(screen.getAllByText(/50\.000/)).toHaveLength(1);
    expect(screen.getByText('Precio total, sin desglose')).toBeInTheDocument();
    expect(screen.queryByText(/1×/)).not.toBeInTheDocument();
  });
});

describe('PresupuestosSection — answering', () => {
  it('marks an older pending budget as replaced and offers no answer buttons for it', () => {
    // The list is newest first: id 2 is the latest.
    renderSection([budget({ id: 2 }), budget({ id: 1 })]);

    const [latest, older] = screen.getAllByTestId('presupuesto-row');
    expect(within(latest).getByText('Pendiente')).toBeInTheDocument();
    expect(within(latest).getByRole('button', { name: 'Aprobar' })).toBeInTheDocument();
    expect(within(older).getByText('Reemplazado')).toBeInTheDocument();
    expect(within(older).queryByText('Pendiente')).not.toBeInTheDocument();
    expect(within(older).queryByRole('button', { name: 'Aprobar' })).not.toBeInTheDocument();
    expect(within(older).queryByRole('button', { name: 'Rechazar' })).not.toBeInTheDocument();
    expect(within(older).getByText('Lo reemplazó un presupuesto más nuevo; solo se puede responder el último.')).toBeInTheDocument();
  });

  it('explains what approving does to the estimated price, by type', async () => {
    renderSection([budget({ id: 2, tipo: 'ADICIONAL' }), budget({ id: 1, estado: 'APROBADO' })]);

    expect(screen.getByText('Al aprobarlo, su total se suma al precio estimado.')).toBeInTheDocument();
    expect(screen.getByText(/si el cliente respondió en persona/)).toBeInTheDocument();
  });

  it('says the original total becomes the estimated price', () => {
    renderSection([budget({ id: 1, tipo: 'ORIGINAL' })]);
    expect(screen.getByText('Al aprobarlo, su total pasa a ser el precio estimado.')).toBeInTheDocument();
  });

  it('still answers the latest budget', async () => {
    const onResponder = renderSection([budget({ id: 2 }), budget({ id: 1 })]);
    await userEvent.click(screen.getByRole('button', { name: 'Aprobar' }));
    expect(onResponder).toHaveBeenCalledWith(2, 'aprobar');
  });
});


describe('PresupuestosSection — who answered', () => {
  it.each([
    ['APROBADO', 'aprobó'],
    ['RECHAZADO', 'rechazó'],
  ] as const)('shows when the customer %s from the link', (estado, verbo) => {
    renderSection([budget({ estado, respondidoPor: 'CLIENTE', fechaRespuesta: '2026-12-18T14:30:00' })]);

    expect(screen.getByText(`El cliente ${verbo} el presupuesto el 18/12 a las 14:30`)).toBeVisible();
  });

  it('says nothing about the customer when the workshop recorded the answer', () => {
    renderSection([budget({ estado: 'APROBADO', respondidoPor: 'TALLER', fechaRespuesta: '2026-12-18T14:30:00' })]);

    expect(screen.queryByText(/El cliente aprobó/)).not.toBeInTheDocument();
  });
});
