import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { expect, it } from 'vitest';
import type { DashboardTaller } from '../../../types';
import { ParaResolver } from './ParaResolver';

const base: DashboardTaller = {
  activas: 9, atrasadas: 0, listosParaRetirar: 5, listosDemorados: 0, diasDemora: 7,
  presupuestosEsperando: 0, avisosPendientes: 0, tiempoPromedioDias: 3,
};
const renderPanel = (taller: Partial<DashboardTaller>, stockBajo = 0) => render(
  <MemoryRouter><ParaResolver taller={{ ...base, ...taller }} stockBajo={stockBajo} /></MemoryRouter>,
);

it('lists only what is pending, overdue first, and each row opens where it is solved', () => {
  renderPanel({ atrasadas: 2, avisosPendientes: 4, listosDemorados: 3, presupuestosEsperando: 1 }, 5);

  const links = within(screen.getByRole('region', { name: 'Para resolver' })).getAllByRole('link');
  expect(links.map((l) => [l.textContent, l.getAttribute('href')])).toEqual([
    ['2 reparaciones atrasadas Pasó la fecha de entrega', '/reparaciones?vista=list'],
    ['4 clientes por avisar Esperan noticias tuyas', '/reparaciones/por-avisar'],
    ['3 equipos sin retirar Listos hace más de 7 días', '/reparaciones?vista=board&etapa=LISTO'],
    ['1 presupuesto sin respuesta Espera el cliente', '/reparaciones?vista=board&etapa=APROBACION'],
    ['5 artículos con stock bajo Conviene reponer', '/inventario'],
  ]);
});

it('says so when there is nothing to solve, also with a backend that does not send the notices', () => {
  renderPanel({ avisosPendientes: undefined });
  expect(screen.getByText('No hay nada pendiente.')).toBeVisible();
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
});
