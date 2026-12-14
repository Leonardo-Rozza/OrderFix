import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PrecioReparacion } from './PrecioReparacion';

const sinPrecio = { total: 0, precioFinal: null, precioEstimado: null };

describe('PrecioReparacion', () => {
  it('muestra el monto cuando hay precio', () => {
    render(<PrecioReparacion reparacion={{ ...sinPrecio, total: 60000 }} />);
    expect(screen.getByText(/60\.000/)).toBeVisible();
    expect(screen.queryByText('Sin precio')).not.toBeInTheDocument();
  });

  it('muestra "Sin precio" atenuado en vez de $ 0 cuando no hay ningún precio', () => {
    render(<PrecioReparacion reparacion={sinPrecio} className="font-bold" />);
    const texto = screen.getByText('Sin precio');
    expect(texto).toHaveClass('text-text-3', 'font-bold');
    expect(screen.queryByText(/\$\s?0/)).not.toBeInTheDocument();
  });

  it('muestra $ 0 cuando el precio final es 0 (sin cargo)', () => {
    render(<PrecioReparacion reparacion={{ ...sinPrecio, precioFinal: 0 }} />);
    expect(screen.getByText(/\$\s?0/)).toBeVisible();
    expect(screen.queryByText('Sin precio')).not.toBeInTheDocument();
  });
});
