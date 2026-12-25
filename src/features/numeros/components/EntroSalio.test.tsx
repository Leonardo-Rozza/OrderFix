import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../../test/renderWithProviders';
import type { CajaResumen } from '../../../types';
import { EntroSalio } from './EntroSalio';

const caja = (totalCobrado: number, salidas?: CajaResumen['salidas']) => ({
  desde: '2026-12-01', hasta: '2026-12-24', totalCobrado, cantidad: 1, porMetodo: {}, cobros: [], salidas,
}) as unknown as CajaResumen;
const mostrar = (datos: CajaResumen) => renderWithProviders(<EntroSalio caja={datos} />);
const cifra = (titulo: string) => screen.getByText(titulo, { selector: 'dt' }).nextElementSibling;

describe('Entró, salió y diferencia', () => {
  it('compara lo cobrado con las salidas y lleva al mismo período', () => {
    mostrar(caja(0.3, { total: 0.1, cantidad: 1 }));
    expect(cifra('Entró')).toHaveTextContent('$ 0,30');
    expect(cifra('Salió')).toHaveTextContent('$ 0,10');
    expect(cifra('Diferencia')).toHaveTextContent('$ 0,20');
    expect(screen.getByText(/no el saldo de tu caja/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Ver salidas' })).toHaveAttribute('href', '/salidas?desde=2026-12-01&hasta=2026-12-24');
  });

  it('si salió más de lo que entró, la diferencia va en negativo', () => {
    mostrar(caja(1000, { total: 2500, cantidad: 2 }));
    expect(cifra('Diferencia')).toHaveTextContent('-$ 1.500');
  });

  it('sin salidas registradas no inventa una diferencia', () => {
    mostrar(caja(1000, { total: 0, cantidad: 0 }));
    expect(screen.getByText(/No hay salidas registradas en este período/)).toBeVisible();
    expect(screen.queryByText('Diferencia')).not.toBeInTheDocument();
  });

  it.each([0, 2])('lleva al cierre de caja solo si está disponible (%s salidas)', (cantidad) => {
    const datos = caja(1000, { total: cantidad * 100, cantidad });
    const { unmount } = renderWithProviders(<EntroSalio caja={datos} conCierre />);
    expect(screen.getByRole('link', { name: 'Cierre de caja' })).toHaveAttribute('href', '/salidas/cierre');
    unmount();
    mostrar(datos);
    expect(screen.queryByRole('link', { name: 'Cierre de caja' })).not.toBeInTheDocument();
  });

  it.each([null, undefined])('no muestra nada si el servidor no manda las salidas (%s)', (salidas) => {
    mostrar(caja(1000, salidas));
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
  });
});
