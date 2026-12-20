import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { usePeriodoNumeros } from '../usePeriodoNumeros';
import { SelectorPeriodo } from './SelectorPeriodo';

const Pantalla = () => <SelectorPeriodo periodo={usePeriodoNumeros()} />;

const render = (entry = '/numeros/cobros') => renderWithProviders(<Pantalla />, { initialEntries: [entry], routePath: '/numeros/:tab' });

describe('SelectorPeriodo', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-19T15:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('arranca en el mes en curso, sin escribirlo en la URL', () => {
    const { router } = render();
    expect(screen.getByRole('heading', { name: 'Diciembre 2026' })).toBeVisible();
    expect(router.state.location.search).toBe('');
  });

  it('la flecha anterior va al mes anterior con un PUSH y conserva lo ajeno', async () => {
    const { router } = render('/numeros/cobros?externo=1');
    await userEvent.setup().click(screen.getByRole('button', { name: /^Mes anterior/ }));
    expect(router.state.location.search).toBe('?externo=1&mes=2026-11');
    expect(router.state.historyAction).toBe('PUSH');
    expect(screen.getByRole('heading', { name: 'Noviembre 2026' })).toBeVisible();
  });

  it('en el mes en curso la flecha siguiente está apagada y explica por qué', () => {
    render();
    const siguiente = screen.getByRole('button', { name: 'Mes siguiente' });
    expect(siguiente).toBeDisabled();
    expect(siguiente).toHaveAccessibleDescription('Diciembre es el mes en curso: todavía no hay un mes siguiente.');
  });

  it('elegir un rango en el calendario lo guarda en la URL y ofrece volver al mes', async () => {
    const user = userEvent.setup();
    const { router } = render('/numeros/ganancias?mes=2026-11');
    expect(screen.queryByRole('button', { name: 'Volver al mes' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Período:/ }));
    await user.click(screen.getByRole('button', { name: /^martes, 3 de noviembre de 2026/ }));
    await user.click(screen.getByRole('button', { name: /^viernes, 20 de noviembre de 2026/ }));
    await user.click(screen.getByRole('button', { name: 'Aplicar' }));

    expect(router.state.location.search).toBe('?desde=2026-11-03&hasta=2026-11-20');
    await user.click(screen.getByRole('button', { name: 'Volver al mes' }));
    expect(router.state.location.search).toBe('?mes=2026-11');
  });

  it('el botón Hoy (Ver solo hoy) elige el día de hoy como rango de un solo día', async () => {
    const { router } = render('/numeros/cobros?mes=2026-10');
    await act(async () => { screen.getByRole('button', { name: 'Ver solo hoy' }).click(); });
    expect(router.state.location.search).toBe('?desde=2026-12-19&hasta=2026-12-19');
  });

  it('con un rango, la flecha anterior parte del mes donde termina', async () => {
    const { router } = render('/numeros/cobros?desde=2026-10-03&hasta=2026-11-20');
    await userEvent.setup().click(screen.getByRole('button', { name: /^Mes anterior/ }));
    expect(router.state.location.search).toBe('?mes=2026-10');
  });
});
