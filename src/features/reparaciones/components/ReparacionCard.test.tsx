import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { getEstadoMeta } from '../../../config/estados';
import type { Reparacion } from '../types';
import { ReparacionCard } from './ReparacionCard';

const base: Reparacion = {
  id: 7,
  equipoId: 3,
  equipoMarca: 'Apple',
  equipoModelo: 'iPhone 13',
  descripcionProblema: 'No enciende',
  estado: 'INGRESADO',
  precioEstimado: null,
  precioFinal: null,
  fechaIngreso: '2026-08-13',
  fechaEstimadaEntrega: null,
  fechaEntrega: null,
  numeroOrden: 'ORD-2026-0007',
  total: 0,
};

const renderCard = (r: Reparacion) =>
  render(
    <ReparacionCard
      reparacion={r}
      meta={getEstadoMeta('INGRESADO')}
      openDisabled={false}
      interactionsDisabled={false}
      botonAbrirRef={() => undefined}
      onOpen={vi.fn()}
      onAdvance={vi.fn()}
      onChangeState={vi.fn()}
    />,
  );

describe('ReparacionCard price', () => {
  it('muestra "Sin precio" cuando la orden no tiene precio ni repuestos', () => {
    renderCard(base);
    expect(screen.getByText('Sin precio')).toBeVisible();
    expect(screen.queryByText(/\$\s?0/)).not.toBeInTheDocument();
  });

  it('muestra el total cuando hay precio', () => {
    renderCard({ ...base, total: 60000 });
    expect(screen.getByText(/60\.000/)).toBeVisible();
  });

  it('conserva $ 0 para un precio final de cero', () => {
    renderCard({ ...base, precioFinal: 0 });
    expect(screen.getByText(/\$\s?0/)).toBeVisible();
  });
});

describe('ReparacionCard advance button', () => {
  it('names the destination in visible text', () => {
    renderCard(base);
    expect(screen.getByRole('button', { name: 'Pasar a En diagnóstico: ORD-2026-0007' })).toHaveTextContent('Pasar a En diagnóstico');
    expect(screen.queryByRole('button', { name: 'Avanzar' })).not.toBeInTheDocument();
  });

  it('is absent when the backend does not allow the normal next state', () => {
    renderCard({ ...base, transicionesPermitidas: ['CANCELADO'] });
    expect(screen.queryByRole('button', { name: /^Pasar a/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Cambiar estado de/ })).toBeVisible();
  });
});
