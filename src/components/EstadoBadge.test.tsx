import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { EstadoBadge } from './EstadoBadge';
import { PresupuestoBadge } from './PresupuestoBadge';
import type { PresupuestoEstado } from '../types';
import type { EstadoReparacion } from '../features/reparaciones';

describe('EstadoBadge', () => {
  it('renderiza un estado conocido', () => {
    render(<EstadoBadge estado="EN_PROCESO" />);
    expect(screen.getByText('En proceso')).toBeInTheDocument();
  });

  it('no crashea si el backend manda un estado que el front no conoce', () => {
    // Ante un estado futuro del contrato, el badge degrada a un pill neutro
    // con el nombre humanizado en vez de crashear.
    render(<EstadoBadge estado={'EN_REVISION_TECNICA' as unknown as EstadoReparacion} />);
    expect(screen.getByText('En revision tecnica')).toBeInTheDocument();
  });
});

describe('PresupuestoBadge', () => {
  it('muestra el estado VENCIDO', () => {
    render(<PresupuestoBadge estado="VENCIDO" />);
    expect(screen.getByText('Vencido')).toBeInTheDocument();
  });

  it('no crashea con un estado desconocido', () => {
    render(<PresupuestoBadge estado={'OTRO' as unknown as PresupuestoEstado} />);
    expect(screen.getByText('OTRO')).toBeInTheDocument();
  });
});
