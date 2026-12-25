import { render, screen } from '@testing-library/react';
import { AxiosError } from 'axios';
import { describe, expect, it } from 'vitest';
import { AppCrash } from './AppCrash';
import { ErrorState } from './ErrorState';

const falla = (status: number) => new AxiosError('fail', 'ERR', undefined, undefined, {
  status, data: {}, statusText: '', headers: { 'x-support-code': 'K7QM-2XRP' }, config: { headers: {} } as never,
});

describe('ErrorState', () => {
  it('muestra el código de ayuda de una falla del servidor', () => {
    render(<ErrorState message="No pudimos cargar los clientes." error={falla(500)} />);
    expect(screen.getByText('No pudimos cargar los clientes.')).toBeInTheDocument();
    expect(screen.getByText(/Código de ayuda/)).toHaveTextContent('Código de ayuda: K7QM-2XRP');
  });

  it('no muestra nada de más cuando no hay código', () => {
    render(<ErrorState error={new AxiosError('Network Error')} />);
    expect(screen.queryByText(/Código de ayuda/)).not.toBeInTheDocument();
  });
});

describe('AppCrash', () => {
  it('no promete un registro que todavía no existe', () => {
    render(<AppCrash />);
    expect(screen.queryByText(/registrado/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Recargar' })).toBeInTheDocument();
  });
});
