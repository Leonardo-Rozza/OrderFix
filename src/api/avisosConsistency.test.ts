import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import {
  reconcileAvisoChanged,
  reconcilePresupuestoChanged,
  reconcileReparacionChanged,
  reconcileReparacionDeleted,
} from './cacheConsistency';
import { queryKeys } from './queryKeys';

const KEY = queryKeys.reparaciones.avisosList({ page: 0, size: 20 });

const seeded = () => {
  const client = new QueryClient();
  client.setQueryData(KEY, { content: [], page: { size: 20, number: 0, totalElements: 0, totalPages: 0 } });
  client.setQueryData(queryKeys.dashboard.all, {});
  return client;
};

const stale = (client: QueryClient) => client.getQueryState(KEY)?.isInvalidated === true;

describe('la lista de clientes por avisar se refresca cuando cambia lo que la define', () => {
  it('al cambiar el estado o editar una reparación', async () => {
    const client = seeded();
    await reconcileReparacionChanged(client, { reparacionId: 7 });
    expect(stale(client)).toBe(true);
  });

  it('al borrar una reparación', async () => {
    const client = seeded();
    await reconcileReparacionDeleted(client, 7);
    expect(stale(client)).toBe(true);
  });

  it('al crear o responder un presupuesto', async () => {
    const client = seeded();
    await reconcilePresupuestoChanged(client, { reparacionId: 7 });
    expect(stale(client)).toBe(true);
  });

  it('al registrar o deshacer un aviso, junto con Inicio y el detalle', async () => {
    const client = seeded();
    client.setQueryData(queryKeys.reparaciones.detail(7), { id: 7 });
    await reconcileAvisoChanged(client, 7);
    expect(stale(client)).toBe(true);
    expect(client.getQueryState(queryKeys.dashboard.all)?.isInvalidated).toBe(true);
    expect(client.getQueryState(queryKeys.reparaciones.detail(7))?.isInvalidated).toBe(true);
  });
});
