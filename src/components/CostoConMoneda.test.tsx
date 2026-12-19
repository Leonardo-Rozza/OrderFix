import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { CostoConMoneda, type EstadoDolar, type MonedaCosto } from './CostoConMoneda';
import type { DolarEnUso } from '../types';

const DOLAR: DolarEnUso = { valor: 1649.18, origen: 'OFICIAL', fecha: '2026-12-18', desactualizado: false };
const sinNbsp = (texto: string | null) => (texto ?? '').replace(/\u00a0/g, ' ');

interface HarnessProps {
  dolar?: DolarEnUso | null;
  estado?: EstadoDolar;
  inicial?: number | '';
  monedaInicial?: MonedaCosto;
  onConfigurar?: () => void;
  onValor?: (valor: number | '') => void;
}

const Harness = ({ estado = 'listo', inicial = '', monedaInicial = 'ARS', onConfigurar, onValor, ...resto }: HarnessProps) => {
  const dolar = 'dolar' in resto ? resto.dolar : DOLAR;
  const [moneda, setMoneda] = useState<MonedaCosto>(monedaInicial);
  const [valor, setValor] = useState<number | ''>(inicial);
  return (
    <CostoConMoneda
      id="costo"
      moneda={moneda}
      onMonedaChange={setMoneda}
      value={valor}
      onChange={(v) => { setValor(v); onValor?.(v); }}
      dolar={dolar}
      estadoDolar={estado}
      onConfigurarDolar={onConfigurar}
    />
  );
};

describe('CostoConMoneda', () => {
  it('ofrece pesos y dólares en un grupo con nombre, con pesos elegido', () => {
    render(<Harness />);
    const grupo = screen.getByRole('group', { name: 'Moneda del costo' });
    expect(grupo).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /pesos/i })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /dólares/i })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByText('US$', { selector: 'span' })).not.toBeInTheDocument();
  });

  it('los botones miden al menos 44 px en celular', () => {
    render(<Harness />);
    for (const boton of screen.getAllByRole('button')) expect(boton.className).toContain('min-h-11');
  });

  it('en dólares muestra el signo US$ y la conversión con la fecha', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole('button', { name: /dólares/i }));
    expect(screen.getByRole('button', { name: /dólares/i })).toHaveAttribute('aria-pressed', 'true');
    await user.type(screen.getByRole('textbox'), '20');
    expect(sinNbsp(screen.getByText(/Dólar del/).textContent)).toBe('US$ 20 × $ 1.649,18 = $ 32.983,60. Dólar del 18/12.');
  });

  it('la conversión sigue al importe mientras se escribe', async () => {
    const user = userEvent.setup();
    render(<Harness monedaInicial="USD" />);
    expect(screen.queryByText(/Dólar del/)).not.toBeInTheDocument();
    await user.type(screen.getByRole('textbox'), '20,5');
    expect(sinNbsp(screen.getByText(/Dólar del/).textContent)).toBe('US$ 20,50 × $ 1.649,18 = $ 33.808,19. Dólar del 18/12.');
  });

  it('no reinterpreta el número al cambiar de moneda: lo borra y avisa', async () => {
    const user = userEvent.setup();
    const onValor = vi.fn();
    render(<Harness inicial={33000} onValor={onValor} />);
    expect(screen.getByRole('textbox')).toHaveValue('33.000');
    await user.click(screen.getByRole('button', { name: /dólares/i }));
    expect(screen.getByRole('textbox')).toHaveValue('');
    expect(onValor).toHaveBeenLastCalledWith('');
    expect(screen.getByRole('status')).toHaveTextContent('Pasaste a dólares');
    await user.type(screen.getByRole('textbox'), '5');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('cambiar de moneda con el campo vacío no avisa nada', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole('button', { name: /dólares/i }));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('sin cotización apaga US$ y dice por qué, con un botón para cargar el propio', async () => {
    const user = userEvent.setup();
    const onConfigurar = vi.fn();
    render(<Harness dolar={null} onConfigurar={onConfigurar} />);
    expect(screen.getByRole('button', { name: /dólares/i })).toBeDisabled();
    expect(screen.getByText(/Todavía no hay cotización del dólar/)).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Cargar mi dólar' }));
    expect(onConfigurar).toHaveBeenCalledOnce();
  });

  it('mientras busca la cotización apaga US$ y lo dice', () => {
    render(<Harness dolar={undefined} estado="cargando" />);
    expect(screen.getByRole('button', { name: /dólares/i })).toBeDisabled();
    expect(screen.getByText(/Estamos buscando la cotización/)).toBeVisible();
  });

  it('si no pudo leer la cotización apaga US$ y lo dice', () => {
    render(<Harness dolar={undefined} estado="error" />);
    expect(screen.getByRole('button', { name: /dólares/i })).toBeDisabled();
    expect(screen.getByText(/No pudimos leer la cotización/)).toBeVisible();
  });

  it('un artículo ya cargado en dólares se puede editar aunque no haya cotización, y se puede volver a pesos', async () => {
    const user = userEvent.setup();
    render(<Harness dolar={null} monedaInicial="USD" inicial={20} />);
    expect(screen.getByRole('textbox')).toHaveValue('20');
    expect(screen.getByRole('button', { name: /pesos/i })).toBeEnabled();
    expect(screen.queryByText(/Dólar del/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /pesos/i }));
    expect(screen.getByRole('button', { name: /pesos/i })).toHaveAttribute('aria-pressed', 'true');
  });
});
