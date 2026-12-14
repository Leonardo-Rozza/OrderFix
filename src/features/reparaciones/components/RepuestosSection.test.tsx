import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Repuesto } from '../../../types';
import { RepuestosSection } from './RepuestosSection';

const repuesto = { id: 1, nombre: 'Pantalla', precio: 10000 } as Repuesto;

const renderSection = (noSeCobran?: boolean) =>
  render(
    <RepuestosSection
      repuestos={[repuesto]}
      totalServidor={10000}
      pending={false}
      error={false}
      success
      editable={false}
      isAdmin
      noSeCobran={noSeCobran}
      onRetry={vi.fn()}
      onAgregar={vi.fn()}
      onEditar={vi.fn()}
      onEliminar={vi.fn()}
    />,
  );

describe('RepuestosSection — orden cancelada', () => {
  it('avisa que los repuestos no se cobran', () => {
    renderSection(true);
    expect(screen.getByText('No se cobran: la orden se canceló.')).toBeVisible();
  });

  it('sin la marca no muestra el aviso', () => {
    renderSection();
    expect(screen.queryByText(/No se cobran/)).not.toBeInTheDocument();
  });
});
