import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { describe, expect, it, vi } from 'vitest';
import { registroEntero } from '../utils/entero';
import { EnteroInput, PorcentajeInput, TelefonoInput } from './CampoFiltrado';

const Registrado = ({ onValor }: { onValor: (valor: number | '') => void }) => {
  const { register, handleSubmit } = useForm({ defaultValues: { cantidad: 7 as number | '' } });
  return (
    <form onSubmit={handleSubmit(({ cantidad }) => onValor(cantidad))}>
      <EnteroInput aria-label="Cantidad" digitos={4} {...register('cantidad', registroEntero)} />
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
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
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

  it('vacío nunca se lee "NaN", ni al reiniciar el formulario', async () => {
    const user = userEvent.setup();
    const Reiniciable = () => {
      const { register, reset, getValues } = useForm({ defaultValues: { cantidad: '' as number | '' } });
      return (
        <>
          <EnteroInput aria-label="Cantidad" digitos={4} {...register('cantidad', registroEntero)} />
          <button type="button" onClick={() => reset(getValues())}>Reiniciar</button>
        </>
      );
    };
    render(<Reiniciable />);
    const campo = screen.getByLabelText('Cantidad');
    expect(campo).toHaveValue('');
    await user.type(campo, '5{Backspace}');
    await user.click(screen.getByRole('button', { name: 'Reiniciar' }));
    expect(campo).toHaveValue('');
  });

  it('las flechas suman y restan dentro de los límites, y el formulario se entera', async () => {
    const onValor = vi.fn();
    const user = userEvent.setup();
    render(<Registrado onValor={onValor} />);
    const campo = screen.getByLabelText('Cantidad');
    await user.click(screen.getByRole('button', { name: 'Sumar 1' }));
    await user.click(screen.getByRole('button', { name: 'Sumar 1' }));
    await user.click(screen.getByRole('button', { name: 'Restar 1' }));
    expect(campo).toHaveValue('8');
    await user.type(campo, '{ArrowUp}{PageUp}');
    expect(campo).toHaveValue('19');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(onValor).toHaveBeenCalledWith(19);

    await user.clear(campo);
    await user.type(campo, '9999{ArrowUp}');
    expect(campo).toHaveValue('9999');
    await user.clear(campo);
    await user.click(screen.getByRole('button', { name: 'Restar 1' }));
    expect(campo).toHaveValue('0');
  });

  it('desde vacío cuenta desde el ejemplo, y mantener apretado repite hasta soltar', () => {
    vi.useFakeTimers();
    try {
      const ConEjemplo = () => {
        const [valor, setValor] = useState('');
        return <EnteroInput aria-label="Días" digitos={4} minimo={1} maximo={95} vacio={90} value={valor} onChange={(event) => setValor(event.target.value)} />;
      };
      render(<ConEjemplo />);
      const sumar = screen.getByRole('button', { name: 'Sumar 1' });
      fireEvent.click(sumar);
      expect(screen.getByLabelText('Días')).toHaveValue('91');
      fireEvent.pointerDown(sumar, { button: 0 });
      act(() => { vi.advanceTimersByTime(400 + 70); });
      expect(screen.getByLabelText('Días')).toHaveValue('93');
      fireEvent.pointerUp(sumar);
      fireEvent.click(sumar);
      act(() => { vi.advanceTimersByTime(1000); });
      expect(screen.getByLabelText('Días')).toHaveValue('93');
    } finally {
      vi.useRealTimers();
    }
  });

  it('deshabilitado no cambia; compacto no muestra flechas', () => {
    const { unmount } = render(<EnteroInput aria-label="Cantidad" digitos={4} disabled defaultValue="3" />);
    expect(screen.getByRole('button', { name: 'Sumar 1' })).toBeDisabled();
    unmount();
    render(<EnteroInput aria-label="Cantidad" digitos={4} compacto />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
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
