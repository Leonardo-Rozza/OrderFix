import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { CajaPanel } from './Cuentas';

const dinero = {
  cobradoHoy: 1000, cobradoMes: 5000, pendienteDeCobro: 2000, ordenesConSaldo: 2, ticketPromedioMes: 3000, entregadasMes: 4,
};

describe('CajaPanel — enlaces a Números', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-19T15:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('lleva Cobrado hoy a los cobros de hoy, Cobrado del mes a los del mes y el ticket a Ganancias', () => {
    renderWithProviders(<CajaPanel dinero={dinero} />);
    const panel = screen.getByRole('region', { name: 'Caja' });
    expect(within(panel).getByRole('link', { name: 'Ver cobros de hoy' }))
      .toHaveAttribute('href', '/numeros/cobros?desde=2026-12-19&hasta=2026-12-19');
    expect(within(panel).getByRole('link', { name: 'Ver cobros del mes' })).toHaveAttribute('href', '/numeros/cobros');
    expect(within(panel).getByRole('link', { name: 'Ver ganancias del mes' })).toHaveAttribute('href', '/numeros/ganancias');
  });
});
