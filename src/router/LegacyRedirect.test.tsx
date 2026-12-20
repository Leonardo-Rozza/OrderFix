import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { useLocation } from 'react-router';
import { renderWithProviders } from '../test/renderWithProviders';
import { LegacyRedirect } from './LegacyRedirect';

const Destino = () => {
  const { pathname, search, hash } = useLocation();
  return <p>{`${pathname}${search}${hash}`}</p>;
};

const render = (entry: string) => renderWithProviders(<Destino />, {
  initialEntries: [entry],
  routePath: '/numeros/cobros',
  additionalRoutes: [{ path: '/caja', element: <LegacyRedirect to="/numeros/cobros" /> }],
});

describe('LegacyRedirect', () => {
  it('lleva a la ruta nueva conservando la query y el hash', async () => {
    render('/caja?desde=2026-08-01&hasta=2026-08-15&externo=1#x');
    expect(await screen.findByText('/numeros/cobros?desde=2026-08-01&hasta=2026-08-15&externo=1#x')).toBeVisible();
  });

  it('reemplaza la entrada: Atrás no vuelve a la ruta vieja', async () => {
    const { router } = render('/caja?mes=2026-11');
    await screen.findByText('/numeros/cobros?mes=2026-11');
    expect(router.state.historyAction).toBe('REPLACE');
  });
});
