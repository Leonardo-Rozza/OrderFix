import { useState } from 'react';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Sugerencia } from '../utils/sugerencias';
import { Modal } from './Modal';
import { SuggestInput } from './SuggestInput';

const MARCAS: Sugerencia[] = [{ label: 'Samsung' }, { label: 'Motorola' }, { label: 'Apple', buscar: ['iPhone'] }];
const MUCHOS: Sugerencia[] = Array.from({ length: 60 }, (_, index) => ({ label: `Galaxy A${index}` }));

const Formulario = ({ inicial = '', sugerencias = MARCAS, onClose = () => undefined }: {
  inicial?: string;
  sugerencias?: Sugerencia[];
  onClose?: () => void;
}) => {
  const [value, setValue] = useState(inicial);
  return (
    <Modal isOpen onClose={onClose} title="Nuevo equipo">
      <label htmlFor="marca">Marca</label>
      <SuggestInput
        id="marca"
        label="Marca"
        value={value}
        onChange={setValue}
        suggestions={sugerencias}
        listLabel="Sugerencias de marca"
        searchPlaceholder="Buscá o escribí otra marca"
        placeholder="Elegí la marca"
      />
    </Modal>
  );
};

const campo = () => screen.getByLabelText(/^Marca/);
const hoja = () => screen.findByRole('dialog', { name: 'Marca' });
const opciones = () => screen.queryAllByRole('option').map((opcion) => opcion.textContent);

describe('SuggestInput en pantallas táctiles', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('pointer: coarse'), addEventListener: vi.fn(), removeEventListener: vi.fn(),
    }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('abre una pantalla propia sin teclado, y al elegir vuelve al campo', async () => {
    const user = userEvent.setup();
    render(<Formulario />);
    expect(campo()).toHaveTextContent('Elegí la marca');

    await user.click(campo());
    const dialogo = await hoja();
    expect(within(dialogo).getByRole('combobox', { name: 'Buscá o escribí otra marca' })).not.toHaveFocus();
    expect(opciones()).toEqual(['Samsung', 'Motorola', 'Apple']);

    await user.click(within(dialogo).getByRole('option', { name: 'Motorola' }));
    expect(screen.queryByRole('dialog', { name: 'Marca' })).not.toBeInTheDocument();
    expect(campo()).toHaveTextContent('Motorola');
    expect(campo()).toHaveAccessibleName('Marca: Motorola');
    await waitFor(() => expect(campo()).toHaveFocus());
  });

  it('una lista larga tampoco abre el teclado hasta que tocan el buscador', async () => {
    const user = userEvent.setup();
    render(<Formulario sugerencias={MUCHOS} />);
    await user.click(campo());
    await hoja();
    expect(screen.getByRole('combobox')).not.toHaveFocus();
    await user.click(screen.getByRole('combobox'));
    await user.keyboard('a54');
    expect(opciones()).toEqual(['Galaxy A54']);
  });

  it('lo escrito a mano se usa con un botón que lo nombra', async () => {
    const user = userEvent.setup();
    render(<Formulario />);
    await user.click(campo());
    await user.type(screen.getByRole('combobox'), ' Kodak ');
    expect(opciones()).toEqual([]);
    expect(screen.getByText('No está en la lista.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Usar «Kodak»' }));
    expect(campo()).toHaveTextContent('Kodak');
  });

  it('Enter usa lo escrito con la escritura de la lista si es la misma palabra', async () => {
    const user = userEvent.setup();
    render(<Formulario />);
    await user.click(campo());
    await user.type(screen.getByRole('combobox'), 'samsung');
    expect(screen.queryByRole('button', { name: /^usar/i })).not.toBeInTheDocument();
    await user.keyboard('{Enter}');
    expect(campo()).toHaveTextContent('Samsung');
  });

  it('con coincidencias a la vista, Enter esconde el teclado en vez de guardar algo a medio escribir', async () => {
    const user = userEvent.setup();
    render(<Formulario sugerencias={MUCHOS} />);
    await user.click(campo());
    await user.type(screen.getByRole('combobox'), 'a5{Enter}');
    expect(await hoja()).toBeInTheDocument();
    expect(screen.getByRole('combobox')).not.toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Usar «a5»' }));
    expect(campo()).toHaveTextContent('a5');
  });

  it('cerrar no cambia nada ni cierra el formulario de abajo', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<Formulario inicial="Apple" onClose={onClose} />);
    await user.click(campo());
    expect(screen.getByRole('option', { name: 'Apple' })).toHaveAttribute('aria-selected', 'true');
    await user.type(screen.getByRole('combobox'), 'otra');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Marca' })).not.toBeInTheDocument();
    expect(campo()).toHaveTextContent('Apple');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('un valor escrito a mano se puede corregir sin empezar de cero', async () => {
    const user = userEvent.setup();
    render(<Formulario inicial="Kodac" />);
    await user.click(campo());
    expect(screen.getByRole('combobox')).toHaveValue('Kodac');
    expect(opciones()).toHaveLength(3);
  });

  it('deja libre el alto del teclado para poder llegar al final de la lista', async () => {
    const viewport = Object.assign(new EventTarget(), { height: 768, offsetTop: 0, scale: 1 });
    vi.stubGlobal('visualViewport', viewport);
    const user = userEvent.setup();
    render(<Formulario />);
    await user.click(campo());
    const lista = screen.getByRole('listbox').parentElement!;
    act(() => {
      viewport.height = window.innerHeight - 336;
      viewport.dispatchEvent(new Event('resize'));
    });
    expect(lista).toHaveStyle({ paddingBottom: '336px' });
  });

  it('sin sugerencias sigue siendo un campo de texto común', async () => {
    const user = userEvent.setup();
    render(<Formulario sugerencias={[]} />);
    await user.type(campo(), 'IdeaPad 3');
    expect(campo()).toHaveValue('IdeaPad 3');
  });
});
