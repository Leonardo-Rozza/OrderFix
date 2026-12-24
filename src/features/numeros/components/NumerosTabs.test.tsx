import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router';
import { renderWithProviders } from '../../../test/renderWithProviders';
import type { CifraEstado } from '../useResumenNumeros';
import type { PeriodoControl } from '../usePeriodoNumeros';
import type { NumerosTab } from '../tabs';

const mocks = vi.hoisted(() => ({
  resumen: {} as {
    cobrosHabilitado: boolean; cobrado: CifraEstado; trabajado: CifraEstado; ganancia: CifraEstado; vendido: CifraEstado;
  },
}));
vi.mock('../useResumenNumeros', () => ({ useResumenNumeros: () => mocks.resumen }));

import { NumerosTabs } from './NumerosTabs';

const periodo = {} as PeriodoControl;

const Sitio = ({ tabs }: { tabs: NumerosTab[] }) => {
  const { pathname, search } = useLocation();
  return (
    <>
      <NumerosTabs tabs={tabs} activa={pathname.endsWith('ganancias') ? 'ganancias' : 'cobros'} periodo={periodo} />
      <p data-testid="url">{`${pathname}${search}`}</p>
    </>
  );
};

const render = (entry = '/numeros/cobros', tabs: NumerosTab[] = ['cobros', 'ganancias']) =>
  renderWithProviders(<Sitio tabs={tabs} />, { initialEntries: [entry], routePath: '/numeros/:tab' });

describe('NumerosTabs', () => {
  beforeEach(() => {
    mocks.resumen = {
      cobrosHabilitado: true,
      cobrado: { tipo: 'listo', valor: 250000 },
      trabajado: { tipo: 'listo', valor: 300000 },
      ganancia: { tipo: 'listo', valor: 100000 },
      vendido: { tipo: 'listo', valor: 45000 },
    };
  });

  it('Productos muestra lo vendido en mostrador y se llega con las flechas', async () => {
    render('/numeros/ganancias', ['cobros', 'ganancias', 'productos']);
    const productos = screen.getByRole('tab', { name: 'Productos' });
    expect(productos).toHaveAccessibleDescription(/Vendido en mostrador\s*\$\s45\.000/);
    screen.getByRole('tab', { name: 'Ganancias' }).focus();
    await userEvent.setup().keyboard('{ArrowRight}');
    expect(screen.getByTestId('url')).toHaveTextContent('/numeros/productos');
    expect(productos).toHaveFocus();
  });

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

  it('cada pestaña es una tarjeta con las cifras del período: Cobrado, Total trabajado y Ganancia', () => {
    render();
    const cobros = screen.getByRole('tab', { name: 'Cobros' });
    expect(cobros).toHaveAccessibleDescription(/Cobrado.*250\.000/);
    const ganancias = screen.getByRole('tab', { name: 'Ganancias' });
    expect(ganancias).toHaveAccessibleDescription(/Total trabajado.*300\.000.*Ganancia.*100\.000/);
  });

  it('la tarjeta elegida se distingue con el borde de acento y la otra no', () => {
    render('/numeros/ganancias');
    expect(screen.getByRole('tab', { name: 'Ganancias' })).toHaveClass('border-primary', 'bg-primary-soft');
    expect(screen.getByRole('tab', { name: 'Cobros' })).not.toHaveClass('border-primary');
  });

  it('una pérdida se rotula Pérdida; sin costos la ganancia es un guion, nunca un importe inventado', () => {
    mocks.resumen.ganancia = { tipo: 'listo', valor: -5000 };
    const { unmount } = render();
    expect(screen.getByRole('tab', { name: 'Ganancias' })).toHaveAccessibleDescription(/Pérdida.*5\.000/);
    unmount();
    mocks.resumen.ganancia = { tipo: 'listo', valor: null };
    render();
    expect(screen.getByRole('tab', { name: 'Ganancias' })).toHaveAccessibleDescription(/Ganancia.*—/);
  });

  it('sin PRO la tarjeta de Cobros no muestra importe y lo dice', () => {
    mocks.resumen.cobrosHabilitado = false;
    render();
    const cobros = screen.getByRole('tab', { name: 'Cobros' });
    expect(cobros).toHaveAccessibleDescription(/Plan PRO/);
    expect(cobros).not.toHaveTextContent('$');
  });

  it('mientras llegan los datos no muestra importes', () => {
    mocks.resumen.cobrado = { tipo: 'cargando' };
    mocks.resumen.trabajado = { tipo: 'cargando' };
    render();
    expect(screen.getByRole('tab', { name: 'Cobros' })).not.toHaveTextContent(/\d/);
  });

  it('explica la diferencia entre cobrado y trabajado debajo de las tarjetas', () => {
    render();
    expect(screen.getByText('Cobrado es lo que entró en el período; Total trabajado son las reparaciones entregadas, se hayan cobrado o no. Las ventas de mostrador van aparte: su ganancia en Ganancias y el detalle en Productos.')).toBeVisible();
  });
});
