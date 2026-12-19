import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SugerenciaPrecio } from './SugerenciaPrecio';

const sinNbsp = (texto: string | null) => (texto ?? '').replace(/\u00a0/g, ' ');

describe('SugerenciaPrecio', () => {
  it('muestra el precio sugerido con el recargo y un botón Usar', async () => {
    const user = userEvent.setup();
    const onUsar = vi.fn();
    render(<SugerenciaPrecio costo={33000} recargo={40} onUsar={onUsar} onDefinir={vi.fn()} />);
    expect(sinNbsp(screen.getByText(/Precio sugerido/).textContent)).toBe('Precio sugerido: $ 46.200 (costo + 40 %)');
    expect(onUsar).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Usar' }));
    expect(onUsar).toHaveBeenCalledWith(46200);
  });

  it('muestra el recargo con coma decimal', () => {
    render(<SugerenciaPrecio costo={1000} recargo={12.5} onUsar={vi.fn()} onDefinir={vi.fn()} />);
    expect(sinNbsp(screen.getByText(/Precio sugerido/).textContent)).toBe('Precio sugerido: $ 1.200 (costo + 12,5 %)');
  });

  it('sin recargo define cómo conseguirlo y ofrece el botón', async () => {
    const user = userEvent.setup();
    const onDefinir = vi.fn();
    render(<SugerenciaPrecio costo={33000} recargo={null} onUsar={vi.fn()} onDefinir={onDefinir} />);
    expect(screen.getByText(/Todavía no definiste cuánto le sumás al costo/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Usar' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Definirlo' }));
    expect(onDefinir).toHaveBeenCalledOnce();
  });

  it('con recargo pero sin costo pide el costo', () => {
    render(<SugerenciaPrecio costo={null} recargo={40} onUsar={vi.fn()} onDefinir={vi.fn()} />);
    expect(screen.getByText('Cargá el costo y te sugerimos un precio.')).toBeVisible();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('no muestra nada mientras no se sabe el recargo', () => {
    const { container } = render(<SugerenciaPrecio costo={33000} recargo={undefined} onUsar={vi.fn()} onDefinir={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('los botones miden al menos 44 px en celular', () => {
    render(<SugerenciaPrecio costo={33000} recargo={40} onUsar={vi.fn()} onDefinir={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Usar' }).className).toContain('min-h-11');
  });
});
