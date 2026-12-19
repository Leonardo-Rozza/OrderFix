import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { API, server } from '../test/server';
import type { Articulo, PreciosConfig } from '../types';
import { useUpdateArticuloMutation } from './mutations/inventario.mutations';
import { useGuardarPreciosConfigMutation } from './mutations/precios.mutations';
import { useArticulosPreciosAtrasadosQuery } from './queries/inventario.queries';
import { usePreciosConfigQuery } from './queries/precios.queries';
import { queryKeys } from './queryKeys';

const CONFIG: PreciosConfig = {
  dolar: { valor: 1649.18, origen: 'OFICIAL', fecha: '2026-12-18', desactualizado: false },
  dolarOficial: { valor: 1649.18, fecha: '2026-12-18' },
  dolarPropio: null,
  recargo: 40,
};

const setup = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, wrapper };
};

describe('precios: consultas', () => {
  it('lee la configuración de /precios/config', async () => {
    server.use(http.get(`${API}/precios/config`, () => HttpResponse.json(CONFIG)));
    const { wrapper } = setup();
    const { result } = renderHook(() => usePreciosConfigQuery(true), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual(CONFIG));
  });

  it('no pide nada cuando no está habilitada (un empleado nunca la pide)', async () => {
    const pedido = vi.fn();
    server.use(http.get(`${API}/precios/config`, () => { pedido(); return HttpResponse.json(CONFIG); }));
    const { wrapper } = setup();
    const { result } = renderHook(() => usePreciosConfigQuery(false), { wrapper });
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(pedido).not.toHaveBeenCalled();
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('lee los artículos con precio atrasado', async () => {
    const atrasado = { id: 3, nombre: 'Módulo', precioAtrasado: true } as Articulo;
    server.use(http.get(`${API}/inventario/precios-atrasados`, () => HttpResponse.json([atrasado])));
    const { wrapper } = setup();
    const { result } = renderHook(() => useArticulosPreciosAtrasadosQuery(true), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual([atrasado]));
  });

  it('no pide los atrasados cuando está apagada', async () => {
    const pedido = vi.fn();
    server.use(http.get(`${API}/inventario/precios-atrasados`, () => { pedido(); return HttpResponse.json([]); }));
    const { wrapper } = setup();
    renderHook(() => useArticulosPreciosAtrasadosQuery(false), { wrapper });
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(pedido).not.toHaveBeenCalled();
  });
});

describe('precios: guardar la configuración', () => {
  it('manda ambos valores y deja la respuesta en la caché', async () => {
    let body: unknown;
    server.use(http.put(`${API}/precios/config`, async ({ request }) => {
      body = await request.json();
      return HttpResponse.json({ ...CONFIG, recargo: 25 });
    }));
    const { wrapper, client } = setup();
    const { result } = renderHook(() => useGuardarPreciosConfigMutation(), { wrapper });

    await act(async () => { await result.current.mutateAsync({ dolarPropio: null, recargo: 25 }); });

    expect(body).toEqual({ dolarPropio: null, recargo: 25 });
    expect(client.getQueryData(queryKeys.precios.config)).toEqual({ ...CONFIG, recargo: 25 });
  });

  it('refresca inventario, opciones de artículos, repuestos, reparaciones y ganancias', async () => {
    server.use(http.put(`${API}/precios/config`, () => HttpResponse.json(CONFIG)));
    const { wrapper, client } = setup();
    const claves = [
      queryKeys.inventario.list({ page: 0, size: 10 }),
      queryKeys.inventario.preciosAtrasados,
      queryKeys.inventario.optionSearch({ q: '', size: 20 }),
      queryKeys.repuestos.byReparacion(5),
      queryKeys.reparaciones.detail(5),
      queryKeys.ganancias.mes('2026-12'),
    ];
    claves.forEach((clave) => client.setQueryData(clave, { cargado: true }));
    const { result } = renderHook(() => useGuardarPreciosConfigMutation(), { wrapper });

    await act(async () => { await result.current.mutateAsync({ dolarPropio: 1500, recargo: 30 }); });

    for (const clave of claves) {
      expect(client.getQueryState(clave)?.isInvalidated, JSON.stringify(clave)).toBe(true);
    }
  });

  it('no deja la caché a medias si el servidor rechaza', async () => {
    server.use(http.put(`${API}/precios/config`, () => HttpResponse.json(
      { code: 'VALIDACION_FALLIDA', message: 'x', details: { campos: { recargo: 'Máximo 1000' } } },
      { status: 400 },
    )));
    const { wrapper, client } = setup();
    client.setQueryData(queryKeys.precios.config, CONFIG);
    const { result } = renderHook(() => useGuardarPreciosConfigMutation(), { wrapper });

    await act(async () => { await expect(result.current.mutateAsync({ dolarPropio: null, recargo: 5000 })).rejects.toBeTruthy(); });

    expect(client.getQueryData(queryKeys.precios.config)).toEqual(CONFIG);
  });
});

describe('precios: guardar un artículo', () => {
  it('vuelve a leer los precios atrasados', async () => {
    server.use(http.put(`${API}/inventario/7`, () => HttpResponse.json({ id: 7 })));
    const { wrapper, client } = setup();
    client.setQueryData(queryKeys.inventario.preciosAtrasados, []);
    const { result } = renderHook(() => useUpdateArticuloMutation(), { wrapper });

    await act(async () => { await result.current.mutateAsync({ id: 7, nombre: 'A', precio: 10 }); });

    expect(client.getQueryState(queryKeys.inventario.preciosAtrasados)?.isInvalidated).toBe(true);
  });
});
