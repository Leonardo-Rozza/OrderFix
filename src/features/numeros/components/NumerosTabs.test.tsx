import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { NumerosTabs } from './NumerosTabs';

const Sitio = ({ tabs }: { tabs: ('cobros' | 'ganancias')[] }) => {
  const { pathname, search } = useLocation();
  return (
    <>
      <NumerosTabs tabs={tabs} activa={pathname.endsWith('ganancias') ? 'ganancias' : 'cobros'} />
      <p data-testid="url">{`${pathname}${search}`}</p>
    </>
  );
};

const render = (entry = '/numeros/cobros', tabs: ('cobros' | 'ganancias')[] = ['cobros', 'ganancias']) =>
  renderWithProviders(<Sitio tabs={tabs} />, { initialEntries: [entry], routePath: '/numeros/:tab' });

describe('NumerosTabs', () => {
  it('es un tablist con una pestaña por sección y la actual seleccionada', () => {
    render('/numeros/ganancias');
    const tablist = screen.getByRole('tablist', { name: 'Secciones de Números' });
    expect(tablist).toBeVisible();
    expect(screen.getByRole('tab', { name: 'Cobros' })).toHaveAttribute('aria-selected', 'false');
    expect(screen.getByRole('tab', { name: 'Ganancias' })).toHaveAttribute('aria-selected', 'true');
  });

  it('solo la pestaña actual entra en el orden de tabulación', () => {
    render();
    expect(screen.getByRole('tab', { name: 'Cobros' })).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('tab', { name: 'Ganancias' })).toHaveAttribute('tabindex', '-1');
  });

  it('cambiar de pestaña navega a su ruta y conserva el período y los parámetros ajenos', async () => {
    const { router } = render('/numeros/cobros?mes=2026-11&externo=1');
    await userEvent.setup().click(screen.getByRole('tab', { name: 'Ganancias' }));
    expect(screen.getByTestId('url')).toHaveTextContent('/numeros/ganancias?mes=2026-11&externo=1');
    expect(router.state.historyAction).toBe('PUSH');
  });

  it('las flechas mueven el foco y activan la pestaña, dando la vuelta', async () => {
    const user = userEvent.setup();
    render('/numeros/cobros?desde=2026-11-03&hasta=2026-11-20');
    screen.getByRole('tab', { name: 'Cobros' }).focus();

    await user.keyboard('{ArrowRight}');
    expect(screen.getByTestId('url')).toHaveTextContent('/numeros/ganancias?desde=2026-11-03&hasta=2026-11-20');
    expect(screen.getByRole('tab', { name: 'Ganancias' })).toHaveFocus();

    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Cobros' })).toHaveFocus();
    expect(screen.getByTestId('url')).toHaveTextContent('/numeros/cobros');

    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('tab', { name: 'Ganancias' })).toHaveFocus();
  });

  it('Inicio y Fin saltan a la primera y a la última pestaña', async () => {
    const user = userEvent.setup();
    render('/numeros/cobros');
    screen.getByRole('tab', { name: 'Cobros' }).focus();
    await user.keyboard('{End}');
    expect(screen.getByRole('tab', { name: 'Ganancias' })).toHaveFocus();
    await user.keyboard('{Home}');
    expect(screen.getByRole('tab', { name: 'Cobros' })).toHaveFocus();
  });

  it('con una sola sección no dibuja pestañas', () => {
    render('/numeros/cobros', ['cobros']);
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
  });
});
