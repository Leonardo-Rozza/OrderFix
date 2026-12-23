import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Sugerencia } from '../utils/sugerencias';
import { SuggestInput } from './SuggestInput';

const MARCAS: Sugerencia[] = [{ label: 'Samsung' }, { label: 'Motorola' }, { label: 'Apple', buscar: ['iPhone'] }];

const Campo = ({ inicial = '', sugerencias = MARCAS, onChange, onSubmit, onEscape }: {
  inicial?: string;
  sugerencias?: Sugerencia[];
  onChange?: (value: string) => void;
  onSubmit?: () => void;
  onEscape?: () => void;
}) => {
  const [value, setValue] = useState(inicial);
  return (
    <form
      onSubmit={(event) => { event.preventDefault(); onSubmit?.(); }}
      onKeyDown={(event) => { if (event.key === 'Escape') onEscape?.(); }}
    >
      <label htmlFor="marca">Marca</label>
      <SuggestInput
        id="marca"
        value={value}
        onChange={(next) => { setValue(next); onChange?.(next); }}
        suggestions={sugerencias}
        label="Marca"
        listLabel="Sugerencias de marca"
        searchPlaceholder="Buscá o escribí otra marca"
      />
      <button type="submit">Guardar</button>
    </form>
  );
};

const campo = () => screen.getByLabelText('Marca');
const opciones = () => screen.queryAllByRole('option').map((opcion) => opcion.textContent);

describe('SuggestInput', () => {
  it('al tocarlo muestra las sugerencias y al elegir una la escribe y cierra', async () => {
    const user = userEvent.setup();
    render(<Campo />);
    expect(campo()).toHaveAttribute('role', 'combobox');
    expect(campo()).toHaveAttribute('aria-expanded', 'false');

    await user.click(campo());
    expect(campo()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('listbox', { name: 'Sugerencias de marca' })).toBeInTheDocument();
    expect(opciones()).toEqual(['Samsung', 'Motorola', 'Apple']);

    await user.click(screen.getByRole('option', { name: 'Motorola' }));
    expect(campo()).toHaveValue('Motorola');
    expect(campo()).toHaveFocus();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('no se abre solo por recibir el foco', async () => {
    const user = userEvent.setup();
    render(<Campo />);
    await user.tab();
    expect(campo()).toHaveFocus();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('filtra al escribir y se maneja con el teclado sin enviar el formulario', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<Campo onSubmit={onSubmit} />);
    await user.type(campo(), 'iph');
    expect(opciones()).toEqual(['Apple']);
    await user.keyboard('{ArrowDown}');
    expect(campo()).toHaveAttribute('aria-activedescendant', screen.getByRole('option', { name: 'Apple' }).id);
    await user.keyboard('{Enter}');
    expect(campo()).toHaveValue('Apple');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('deja lo escrito a mano y dice que se guarda así', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<Campo onSubmit={onSubmit} />);
    await user.type(campo(), 'Kodak');
    expect(opciones()).toEqual([]);
    expect(screen.getByText('No está en la lista. Se guarda como lo escribiste.')).toBeInTheDocument();
    await user.keyboard('{Enter}');
    expect(campo()).toHaveValue('Kodak');
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('nunca reemplaza lo escrito por algo parecido', async () => {
    const user = userEvent.setup();
    render(<Campo />);
    await user.type(campo(), 'Moto');
    await user.tab();
    expect(campo()).toHaveValue('Moto');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('unifica la escritura de la misma palabra al salir', async () => {
    const user = userEvent.setup();
    render(<Campo />);
    await user.type(campo(), ' samsung ');
    await user.tab();
    expect(campo()).toHaveValue('Samsung');
  });

  it('no toca un valor anterior si nadie escribió', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Campo inicial="samsung" onChange={onChange} />);
    await user.click(campo());
    expect(opciones()).toHaveLength(3);
    await user.tab();
    expect(campo()).toHaveValue('samsung');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('Escape cierra la lista antes que nada', async () => {
    const user = userEvent.setup();
    const onEscape = vi.fn();
    render(<Campo onEscape={onEscape} />);
    await user.click(campo());
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(onEscape).not.toHaveBeenCalled();
    await user.keyboard('{Escape}');
    expect(onEscape).toHaveBeenCalledTimes(1);
  });

  it('sin sugerencias es un campo de texto común', async () => {
    const user = userEvent.setup();
    render(<Campo sugerencias={[]} />);
    expect(campo()).not.toHaveAttribute('role');
    await user.type(campo(), 'IdeaPad 3');
    expect(campo()).toHaveValue('IdeaPad 3');
    expect(screen.queryByText(/no está en la lista/i)).not.toBeInTheDocument();
  });
});
