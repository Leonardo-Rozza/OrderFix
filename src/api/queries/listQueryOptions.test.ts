import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../axios';
import { queryClient } from '../queryClient';
import { queryKeys } from '../queryKeys';
import { authStore } from '../../store/auth.store';
import { clientesListQueryOptions } from '../../features/clientes';
import { equiposListQueryOptions } from '../../features/equipos';
import { repuestosListQueryOptions } from './repuestos.queries';
import { inventarioListQueryOptions } from './inventario.queries';
import { dashboardQueryOptions } from './dashboard.queries';
import { cajaQueryOptions } from './cobros.queries';
import { usuariosQueryOptions } from './usuarios.queries';
import { reparacionesBoardQueryOptions, reparacionesListQueryOptions } from '../../features/reparaciones';

const THIRTY_MINUTES = 30 * 60 * 1000;
const params = { q: '', page: 0, size: 20, sort: 'id,desc' };

type Fetcher = { queryFn?: unknown; queryKey: readonly unknown[]; gcTime?: number };
const run = (options: Fetcher) => (options.queryFn as (context: unknown) => Promise<unknown>)({
  pageParam: 0,
  signal: new AbortController().signal,
});

afterEach(() => vi.restoreAllMocks());

describe('definiciones de consulta compartidas', () => {
  it('cada definición usa la clave de queryKeys, que es la que lee el hook', () => {
    expect(clientesListQueryOptions(params).queryKey).toEqual(queryKeys.clientes.list(params));
    expect(equiposListQueryOptions(params).queryKey).toEqual(queryKeys.equipos.list(params));
    expect(repuestosListQueryOptions(params).queryKey).toEqual(queryKeys.repuestos.list(params));
    expect(inventarioListQueryOptions(params).queryKey).toEqual(queryKeys.inventario.list(params));
    expect(reparacionesListQueryOptions(params).queryKey).toEqual(queryKeys.reparaciones.list(params));
    expect(dashboardQueryOptions().queryKey).toEqual(queryKeys.dashboard.all);
    expect(cajaQueryOptions({}).queryKey).toEqual(queryKeys.caja.range({}));
    expect(usuariosQueryOptions().queryKey).toEqual(queryKeys.usuarios.all);
    expect(reparacionesBoardQueryOptions({ estado: 'INGRESADO', q: ' ' }).queryKey)
      .toEqual(queryKeys.reparaciones.board('INGRESADO', { q: '', size: 20, sort: 'id,desc' }));
  });

  it('clientes, equipos, repuestos y reparaciones (lista y tablero) viven 30 minutos sin observadores', () => {
    expect(clientesListQueryOptions(params).gcTime).toBe(THIRTY_MINUTES);
    expect(equiposListQueryOptions(params).gcTime).toBe(THIRTY_MINUTES);
    expect(repuestosListQueryOptions(params).gcTime).toBe(THIRTY_MINUTES);
    expect(reparacionesListQueryOptions(params).gcTime).toBe(THIRTY_MINUTES);
    expect(reparacionesBoardQueryOptions({ estado: 'INGRESADO', q: '' }).gcTime).toBe(THIRTY_MINUTES);
  });

  it('inventario, caja, usuarios y el dashboard conservan el gcTime por defecto', () => {
    for (const options of [
      inventarioListQueryOptions(params),
      cajaQueryOptions({}),
      usuariosQueryOptions(),
      dashboardQueryOptions(),
    ]) expect(options.gcTime).toBeUndefined();
  });

  it.each([
    ['equipos', (mode?: 'inline') => equiposListQueryOptions(params, mode)],
    ['repuestos', (mode?: 'inline') => repuestosListQueryOptions(params, mode)],
    ['inventario', (mode?: 'inline') => inventarioListQueryOptions(params, mode)],
    ['reparaciones', (mode?: 'inline') => reparacionesListQueryOptions(params, mode)],
    ['dashboard', (mode?: 'inline') => dashboardQueryOptions(mode)],
    ['caja', (mode?: 'inline') => cajaQueryOptions({}, mode)],
    ['usuarios', (mode?: 'inline') => usuariosQueryOptions(mode)],
  ])('%s: el fallo se muestra inline sólo si se pide (una precarga no debe tostar)', async (_name, build) => {
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue({ data: { content: [] } });

    await run(build('inline'));
    await run(build());

    expect(get.mock.calls[0][1]).toMatchObject({ errorMode: 'inline' });
    expect(get.mock.calls[1][1]?.errorMode).toBeUndefined();
  });

  it('el gcTime largo no sobrevive al cierre de sesión: logout vacía la caché', () => {
    queryClient.setQueryData(clientesListQueryOptions(params).queryKey, { content: [] });
    queryClient.setQueryData(reparacionesBoardQueryOptions({ estado: 'INGRESADO', q: '' }).queryKey, { pages: [], pageParams: [] });

    authStore.getState().logout();

    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
  });
});
