import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { describe, expect, it, vi } from 'vitest';
import { EnteroInput, PorcentajeInput, TelefonoInput } from './CampoFiltrado';

const Registrado = ({ onValor }: { onValor: (valor: number) => void }) => {
  const { register, handleSubmit } = useForm({ defaultValues: { cantidad: 7 } });
  return (
    <form onSubmit={handleSubmit(({ cantidad }) => onValor(cantidad))}>
      <EnteroInput aria-label="Cantidad" digitos={4} {...register('cantidad', { valueAsNumber: true })} />
      <button type="submit">Guardar</button>
    </form>
  );
};

const Controlado = () => {
  const [valor, setValor] = useState('');
  return <EnteroInput aria-label="Cantidad" digitos={7} value={valor} onChange={(event) => setValor(event.target.value)} />;
};

describe('EnteroInput', () => {
  it('entrega un número y solo deja escribir dígitos, hasta el tope', async () => {
    const onValor = vi.fn();
    const user = userEvent.setup();
    render(<Registrado onValor={onValor} />);
    const campo = screen.getByLabelText('Cantidad');
    expect(campo).toHaveValue('7');

    await user.clear(campo);
    await user.type(campo, '-1e+2x345');
    expect(campo).toHaveValue('1234');
    await user.click(screen.getByRole('button'));
    expect(onValor).toHaveBeenCalledWith(1234);
  });

  it.each([['1.500', '1500'], ['12,5', '12'], ['12.50', '12'], ['abc', ''], ['3 🔧', '3']])('pegar %j deja %j', async (pegado, queda) => {
    const user = userEvent.setup();
    render(<Controlado />);
    await user.click(screen.getByLabelText('Cantidad'));
    await user.paste(pegado);
    expect(screen.getByLabelText('Cantidad')).toHaveValue(queda);
  });

  it.each(['1,5', '1.5'])('una cantidad con decimales no termina siendo otra: %s', async (escrito) => {
    const user = userEvent.setup();
    render(<Controlado />);
    const campo = screen.getByLabelText('Cantidad');
    await user.type(campo, escrito);
    expect(campo).toHaveValue('1');
    expect(screen.getByRole('status')).toHaveTextContent('sin puntos ni comas');
    await user.type(campo, '{Backspace}25');
    expect(campo).toHaveValue('25');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('una letra en el medio no mueve el cursor', async () => {
    const user = userEvent.setup();
    render(<Controlado />);
    const campo = screen.getByLabelText<HTMLInputElement>('Cantidad');
    await user.type(campo, '1234');
    await user.type(campo, 'x9', { initialSelectionStart: 2, initialSelectionEnd: 2 });
    expect(campo).toHaveValue('12934');
  });
});

describe('TelefonoInput', () => {
  it('deja el teléfono y descarta letras y emojis', async () => {
    const user = userEvent.setup();
    render(<TelefonoInput aria-label="Teléfono" />);
    await user.type(screen.getByLabelText('Teléfono'), '+54 9 (11) 5555-1234 casa 📱');
    expect(screen.getByLabelText<HTMLInputElement>('Teléfono').value.trim()).toBe('+54 9 (11) 5555-1234');
  });
});

describe('PorcentajeInput', () => {
  it('toma la coma pero no las letras ni los emojis', async () => {
    const user = userEvent.setup();
    render(<PorcentajeInput aria-label="Porcentaje" />);
    await user.type(screen.getByLabelText('Porcentaje'), 'un 12,5% 🔧');
    expect(screen.getByLabelText('Porcentaje')).toHaveValue('12,5');
  });
});
