import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Reparacion } from '../types';
import { DetalleCabecera } from './DetalleCabecera';

const reparacion: Reparacion = {
  id: 4,
  equipoId: 3,
  equipoMarca: 'Lenovo',
  equipoModelo: 'IdeaPad 3',
  descripcionProblema: 'No enciende',
  estado: 'EN_PROCESO',
  precioEstimado: 45000,
  precioFinal: null,
  fechaIngreso: '2026-12-14',
  fechaEstimadaEntrega: null,
  fechaEntrega: null,
  numeroOrden: 'ORD-2026-0004',
  total: 45000,
  saldo: 45000,
  excedente: 0,
  estadoPago: 'SIN_COBRAR',
};

describe('DetalleCabecera responsive layout', () => {
  it('pone los badges en su propia fila bajo el título en mobile y a la derecha desde sm', () => {
    render(<DetalleCabecera reparacion={reparacion} onVerOrigen={vi.fn()} />);

    const grupo = screen.getByText('En proceso').closest('div');
    expect(grupo).toHaveClass('w-full', 'sm:w-auto', 'sm:flex-col', 'sm:items-end');
  });

  it('nunca parte el número de orden', () => {
    render(<DetalleCabecera reparacion={reparacion} onVerOrigen={vi.fn()} />);

    expect(screen.getByText('ORD-2026-0004')).toHaveClass('whitespace-nowrap');
  });
});
