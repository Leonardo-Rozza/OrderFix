import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { MoneyInput } from './MoneyInput';

// Wrapper controlado para probar el formateo en vivo.
const Harness = ({ onValue }: { onValue?: (v: number | '') => void }) => {
  const [value, setValue] = useState<number | ''>('');
  return (
    <MoneyInput
      id="m"
      value={value}
      onChange={(v) => {
        setValue(v);
        onValue?.(v);
      }}
    />
  );
};

describe('MoneyInput', () => {
  it('formatea con separador de miles mientras se escribe', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const input = screen.getByRole('textbox');
    await user.type(input, '40000');
    expect(input).toHaveValue('40.000');
  });

  it('entrega el number crudo al form', async () => {
    const user = userEvent.setup();
    const onValue = vi.fn();
    render(<Harness onValue={onValue} />);
    await user.type(screen.getByRole('textbox'), '12500');
    expect(onValue).toHaveBeenLastCalledWith(12500);
  });

  it('recorta a 8 dígitos (tope del DECIMAL del backend)', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const input = screen.getByRole('textbox');
    await user.type(input, '123456789'); // 9 dígitos
    expect(input).toHaveValue('12.345.678');
  });

  it('ignora letras y símbolos, solo toma los dígitos', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const input = screen.getByRole('textbox');
    await user.type(input, 'abc12de34');
    expect(input).toHaveValue('1.234');
  });

  it('reenvía atributos ARIA y usa teclado numérico móvil', () => {
    render(
      <MoneyInput
        id="monto"
        value=""
        onChange={vi.fn()}
        hasError
        aria-describedby="monto-error"
        aria-required
      />,
    );
    const input = screen.getByRole('textbox');
    expect(input).toHaveAttribute('inputmode', 'numeric');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-describedby', 'monto-error');
    expect(input).toHaveAttribute('aria-required', 'true');
  });

  it('conserva el caret al editar en el medio del monto formateado', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const input = screen.getByRole('textbox') as HTMLInputElement;
    await user.type(input, '12345');
    expect(input).toHaveValue('12.345');

    input.setSelectionRange(2, 2);
    await user.type(input, '9', { skipClick: true });
    expect(input).toHaveValue('129.345');
    expect(input.selectionStart).toBe(3);
  });

  describe('with cents', () => {
    const CentsHarness = ({ initial, onValue }: { initial: number | ''; onValue?: (v: number | '') => void }) => {
      const [value, setValue] = useState<number | ''>(initial);
      return (
        <MoneyInput id="c" cents value={value} onChange={(v) => { setValue(v); onValue?.(v); }} />
      );
    };

    it.each([
      [1234.5, '1.234,5'],
      [1234.56, '1.234,56'],
      [0.05, '0,05'],
      [1234, '1.234'],
      [0, '0'],
    ])('shows %s as %s without rounding it', (initial, shown) => {
      render(<CentsHarness initial={initial} />);
      expect(screen.getByRole('textbox')).toHaveValue(shown);
    });

    it('does not change a prefilled decimal that the user never touches', () => {
      const onValue = vi.fn();
      render(<CentsHarness initial={1234.5} onValue={onValue} />);
      expect(screen.getByRole('textbox')).toHaveValue('1.234,5');
      expect(onValue).not.toHaveBeenCalled();
    });

    it('keeps the decimals when a digit is typed after them', async () => {
      const user = userEvent.setup();
      const onValue = vi.fn();
      render(<CentsHarness initial={1234.5} onValue={onValue} />);
      const input = screen.getByRole('textbox');
      await user.click(input);
      await user.keyboard('{End}6');
      expect(onValue).toHaveBeenLastCalledWith(1234.56);
      expect(input).toHaveValue('1.234,56');
    });

    it('lets the user type cents from scratch and ignores a third decimal', async () => {
      const user = userEvent.setup();
      const onValue = vi.fn();
      render(<CentsHarness initial="" onValue={onValue} />);
      const input = screen.getByRole('textbox');
      await user.type(input, '1234,');
      expect(input).toHaveValue('1.234,');
      expect(onValue).toHaveBeenLastCalledWith(1234);
      await user.type(input, '507');
      expect(input).toHaveValue('1.234,50');
      expect(onValue).toHaveBeenLastCalledWith(1234.5);
    });

    it('takes a typed or pasted decimal point as the comma, never as thousands', async () => {
      const user = userEvent.setup();
      const onValue = vi.fn();
      render(<CentsHarness initial="" onValue={onValue} />);
      const input = screen.getByRole('textbox');
      await user.type(input, '1234.50');
      expect(input).toHaveValue('1.234,50');
      expect(onValue).toHaveBeenLastCalledWith(1234.5);

      await user.clear(input);
      await user.paste('987.65');
      expect(onValue).toHaveBeenLastCalledWith(987.65);

      await user.clear(input);
      await user.paste('12.345');
      expect(onValue).toHaveBeenLastCalledWith(12345);
    });

    it.each([
      ['850.50', 850.5],
      ['850,50', 850.5],
      ['12.345', 12345],
      ['1.234,50', 1234.5],
    ])('reads %s inserted at once (phone keyboard, dictation) as %s', (texto, esperado) => {
      const onValue = vi.fn();
      render(<CentsHarness initial="" onValue={onValue} />);
      fireEvent.input(screen.getByRole('textbox'), { target: { value: texto }, data: texto, inputType: 'insertText' });
      expect(onValue).toHaveBeenLastCalledWith(esperado);
    });

    it('a leftover thousands separator is not a decimal point when a digit is deleted', async () => {
      const user = userEvent.setup();
      const onValue = vi.fn();
      render(<CentsHarness initial={1234} onValue={onValue} />);
      const input = screen.getByRole<HTMLInputElement>('textbox');
      await user.click(input);
      input.setSelectionRange(3, 3);
      await user.keyboard('{Backspace}');
      expect(onValue).toHaveBeenLastCalledWith(134);
    });

    it('removes the cents by backspacing over them', async () => {
      const user = userEvent.setup();
      const onValue = vi.fn();
      render(<CentsHarness initial={1234.5} onValue={onValue} />);
      const input = screen.getByRole('textbox');
      await user.click(input);
      await user.keyboard('{End}{Backspace}{Backspace}');
      expect(onValue).toHaveBeenLastCalledWith(1234);
      expect(input).toHaveValue('1.234');
    });

    it('accepts a zero value and asks for the decimal keypad', async () => {
      const user = userEvent.setup();
      const onValue = vi.fn();
      render(<CentsHarness initial="" onValue={onValue} />);
      const input = screen.getByRole('textbox');
      await user.type(input, '0');
      expect(onValue).toHaveBeenLastCalledWith(0);
      expect(input).toHaveValue('0');
      expect(input).toHaveAttribute('inputmode', 'decimal');
    });

    it('still limits the integer part to 8 digits', async () => {
      const user = userEvent.setup();
      render(<CentsHarness initial="" />);
      const input = screen.getByRole('textbox');
      await user.type(input, '123456789,5');
      expect(input).toHaveValue('12.345.678,5');
    });
  });

  describe('without cents', () => {
    const NOTICE = 'Este monto va en pesos enteros, sin centavos.';
    const WholePesos = () => {
      const [value, setValue] = useState<number | ''>('');
      return <MoneyInput aria-label="monto" value={value} onChange={setValue} />;
    };

    it.each(['40,5', '1500,50', '1.500,50'])('never turns the cents of %s into pesos, and says so', async (typed) => {
      const user = userEvent.setup();
      render(<WholePesos />);
      const input = screen.getByRole('textbox');
      await user.type(input, typed);
      expect(input).toHaveValue(typed.startsWith('40') ? '40' : '1.500');
      expect(screen.getByRole('status')).toHaveTextContent(NOTICE);
    });

    it.each(['1500,50', '1500.50', '$ 1.500,50'])('keeps the whole pesos of a pasted %s', async (pasted) => {
      const user = userEvent.setup();
      render(<WholePesos />);
      const input = screen.getByRole('textbox');
      await user.click(input);
      await user.paste(pasted);
      expect(input).toHaveValue('1.500');
      expect(screen.getByRole('status')).toHaveTextContent(NOTICE);
    });

    it('takes a typed thousands separator as such and keeps working after the notice', async () => {
      const user = userEvent.setup();
      render(<WholePesos />);
      const input = screen.getByRole('textbox');
      await user.type(input, '1.500');
      expect(input).toHaveValue('1.500');
      expect(screen.queryByText(NOTICE)).not.toBeInTheDocument();

      await user.type(input, ',5{Backspace}');
      expect(input).toHaveValue('150');
      expect(screen.queryByText(NOTICE)).not.toBeInTheDocument();
      await user.type(input, '9');
      expect(input).toHaveValue('1.509');
    });

    it('accepts more digits when the person comes back to the field', async () => {
      const user = userEvent.setup();
      render(<WholePesos />);
      const input = screen.getByRole('textbox');
      await user.type(input, '40,');
      await user.tab();
      await user.type(input, '0');
      expect(input).toHaveValue('400');
    });
  });
  describe('currency', () => {
    const UsdHarness = ({ onValue }: { onValue?: (v: number | '') => void }) => {
      const [value, setValue] = useState<number | ''>('');
      return (
        <MoneyInput
          id="usd"
          cents
          currency="USD"
          value={value}
          onChange={(v) => { setValue(v); onValue?.(v); }}
        />
      );
    };

    it('shows the US$ sign instead of $', () => {
      render(<UsdHarness />);
      expect(screen.getByText('US$')).toBeInTheDocument();
    });

    it('keeps the peso sign by default', () => {
      render(<Harness />);
      expect(screen.getByText('$')).toBeInTheDocument();
      expect(screen.queryByText('US$')).not.toBeInTheDocument();
    });

    it('limits dollars to 4 integer digits (max 9999,99)', async () => {
      const user = userEvent.setup();
      const onValue = vi.fn();
      render(<UsdHarness onValue={onValue} />);
      const input = screen.getByRole('textbox');
      await user.type(input, '123456,789');
      expect(input).toHaveValue('1.234,78');
      expect(onValue).toHaveBeenLastCalledWith(1234.78);
    });

    it('accepts an explicit digit limit', async () => {
      const user = userEvent.setup();
      const Limited = () => {
        const [value, setValue] = useState<number | ''>('');
        return <MoneyInput id="d" maxDigits={4} value={value} onChange={setValue} />;
      };
      render(<Limited />);
      const input = screen.getByRole('textbox');
      await user.type(input, '12345');
      expect(input).toHaveValue('1.234');
    });
  });
});
