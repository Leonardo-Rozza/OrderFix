import { describe, it, expect, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { http, HttpResponse } from 'msw';
import { server, API } from '../../../test/server';
import { useCambiarEstadoMutation } from './reparaciones.mutations';
import { showError } from '../../../utils/toast';
import type { Reparacion } from '../types';

vi.mock('../../../utils/toast', async (original) => ({
  ...await original<typeof import('../../../utils/toast')>(),
  showError: vi.fn(),
  showSuccess: vi.fn(),
}));

const baseRep: Reparacion = {
  id: 1,
  equipoId: 10,
  descripcionProblema: 'x',
  estado: 'INGRESADO',
  precioEstimado: null,
  precioFinal: null,
  fechaIngreso: null,
  fechaEstimadaEntrega: null,
  fechaEntrega: null,
};

const KEY = ['reparaciones', { q: undefined, page: 0, size: 20 }];
type Page = { content: Reparacion[]; page: { size: number; number: number; totalElements: number; totalPages: number } };

const setup = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  client.setQueryData<Page>(KEY, { content: [baseRep], page: { size: 20, number: 0, totalElements: 1, totalPages: 1 } });
  client.setQueryData<Reparacion>(['reparacion', 1], baseRep);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(() => useCambiarEstadoMutation(), { wrapper });
  const estadoEnCache = () => client.getQueryData<Page>(KEY)?.content[0].estado;
  const estadoDetalle = () => client.getQueryData<Reparacion>(['reparacion', 1])?.estado;
  return { result, client, estadoEnCache, estadoDetalle, invalidate };
};

describe('useCambiarEstadoMutation (confirmada por servidor)', () => {
  it('mantiene la cache confirmada mientras espera, manda { estado } y reconcilia al responder', async () => {
    let body: unknown;
    let releaseResponse!: () => void;
    const responseGate = new Promise<void>((resolve) => {
      releaseResponse = resolve;
    });
    server.use(
      http.patch(`${API}/reparaciones/1/estado`, async ({ request }) => {
        body = await request.json();
        await responseGate;
        return HttpResponse.json({ ...baseRep, estado: 'EN_PROCESO' });
      })
    );
    const { result, client, estadoEnCache, estadoDetalle, invalidate } = setup();

    act(() => result.current.mutate({ id: 1, estado: 'EN_PROCESO' }));

    await waitFor(() => expect(result.current.isPending).toBe(true));
    expect(estadoEnCache()).toBe('INGRESADO');
    expect(estadoDetalle()).toBe('INGRESADO');

    act(() => releaseResponse());
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    // Las páginas inactivas no se parchean dentro del filtro equivocado: quedan
    // stale para que la próxima lectura traiga membresía y totales del servidor.
    expect(estadoEnCache()).toBe('INGRESADO');
    expect(client.getQueryState(KEY)?.isInvalidated).toBe(true);
    expect(estadoDetalle()).toBe('EN_PROCESO');
    // El backend nuevo espera { estado: "..." }, no el string crudo
    expect(body).toEqual({ estado: 'EN_PROCESO' });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['dashboard'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['cobros', 1] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['recibo', 1] });
  });

  it('marca stale tanto páginas filtradas como sub-listados planos sin reescribir su membresía', async () => {
    server.use(
      http.patch(`${API}/reparaciones/1/estado`, () =>
        HttpResponse.json({ ...baseRep, estado: 'EN_DIAGNOSTICO' })
      )
    );
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    client.setQueryData<Page>(KEY, { content: [baseRep], page: { size: 20, number: 0, totalElements: 1, totalPages: 1 } });
    client.setQueryData<Reparacion[]>(['reparaciones', 'equipo', 10], [baseRep]);
    client.setQueryData<Reparacion>(['reparacion', 1], baseRep);
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useCambiarEstadoMutation(), { wrapper });

    act(() => result.current.mutate({ id: 1, estado: 'EN_DIAGNOSTICO' }));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(client.getQueryData<Page>(KEY)?.content[0].estado).toBe('INGRESADO');
    expect(client.getQueryData<Reparacion[]>(['reparaciones', 'equipo', 10])?.[0].estado).toBe('INGRESADO');
    expect(client.getQueryState(KEY)?.isInvalidated).toBe(true);
    expect(client.getQueryState(['reparaciones', 'equipo', 10])?.isInvalidated).toBe(true);
    expect(client.getQueryData<Reparacion>(['reparacion', 1])?.estado).toBe('EN_DIAGNOSTICO');
  });

  it('cancelar manda los repuestos que no vuelven al stock e invalida repuestos e inventario', async () => {
    let body: unknown;
    server.use(
      http.patch(`${API}/reparaciones/1/estado`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ ...baseRep, estado: 'CANCELADO' });
      }),
    );
    const { result, invalidate } = setup();

    act(() => result.current.mutate({ id: 1, estado: 'CANCELADO', precioFinal: 0, repuestosSinDevolver: [5, 6] }));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(body).toEqual({ estado: 'CANCELADO', precioFinal: 0, repuestosSinDevolver: [5, 6] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['repuestos'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['inventario'] });
  });

  it('cancelar sin repuestos para dejar afuera no manda la lista (todos vuelven)', async () => {
    let body: unknown;
    server.use(
      http.patch(`${API}/reparaciones/1/estado`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ ...baseRep, estado: 'CANCELADO' });
      }),
    );
    const { result } = setup();

    act(() => result.current.mutate({ id: 1, estado: 'CANCELADO', precioFinal: 0, repuestosSinDevolver: [] }));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(body).toEqual({ estado: 'CANCELADO', precioFinal: 0 });
  });

  it('no inventa ningún estado si el backend falla', async () => {
    server.use(
      http.patch(`${API}/reparaciones/1/estado`, () => new HttpResponse(null, { status: 500 }))
    );
    const { result, estadoEnCache, estadoDetalle } = setup();

    act(() => result.current.mutate({ id: 1, estado: 'EN_PROCESO' }));

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(estadoEnCache()).toBe('INGRESADO');
    expect(estadoDetalle()).toBe('INGRESADO');
  });

  it('entregar una orden sin precio final manda estado y precio en un solo PATCH', async () => {
    let body: Record<string, unknown> | undefined;
    let puts = 0;
    server.use(
      http.put(`${API}/reparaciones/1`, () => { puts += 1; return HttpResponse.json(baseRep); }),
      http.patch(`${API}/reparaciones/1/estado`, async ({ request }) => {
        body = await request.json() as Record<string, unknown>;
        return HttpResponse.json({ ...baseRep, estado: 'ENTREGADO', precioFinal: 0 });
      }),
    );
    const { result, estadoDetalle } = setup();

    act(() => result.current.mutate({ id: 1, estado: 'ENTREGADO', precioFinal: 0 }));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(puts).toBe(0);
    expect(body).toEqual({ estado: 'ENTREGADO', precioFinal: 0 });
    expect(estadoDetalle()).toBe('ENTREGADO');
  });

  it('un error por código se informa con el mensaje claro, no con el texto crudo', async () => {
    server.use(
      http.patch(`${API}/reparaciones/1/estado`, () => HttpResponse.json(
        { code: 'PRECIO_FINAL_REQUERIDO', message: 'Para entregar la orden cargá el precio final (puede ser 0).' },
        { status: 409 },
      )),
    );
    const { result } = setup();

    act(() => result.current.mutate({ id: 1, estado: 'ENTREGADO' }));

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(showError).toHaveBeenCalledWith(expect.stringContaining('entregar, cancelar o abandonar'));
  });

  it('cancelar manda estado y cargo por revisión (aunque sea 0) en un solo PATCH', async () => {
    let body: Record<string, unknown> | undefined;
    server.use(
      http.patch(`${API}/reparaciones/1/estado`, async ({ request }) => {
        body = await request.json() as Record<string, unknown>;
        return HttpResponse.json({ ...baseRep, estado: 'CANCELADO', precioFinal: 0 });
      }),
    );
    const { result } = setup();

    act(() => result.current.mutate({ id: 1, estado: 'CANCELADO', precioFinal: 0 }));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(body).toEqual({ estado: 'CANCELADO', precioFinal: 0 });
  });

  it('cancelar sin cargo: el 409 PRECIO_FINAL_REQUERIDO dice que hay que indicar el cargo por revisión', async () => {
    server.use(
      http.patch(`${API}/reparaciones/1/estado`, () => HttpResponse.json(
        { code: 'PRECIO_FINAL_REQUERIDO', message: 'Para cancelar la orden indicá cuánto le cobrás por la revisión (puede ser 0).' },
        { status: 409 },
      )),
    );
    const { result } = setup();

    act(() => result.current.mutate({ id: 1, estado: 'CANCELADO' }));

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(showError).toHaveBeenLastCalledWith(expect.stringMatching(/cancel.*cargo por revisión.*\$0/s));
  });

  it('abandonar sin precio: el 409 PRECIO_FINAL_REQUERIDO se informa con el mensaje claro', async () => {
    server.use(
      http.patch(`${API}/reparaciones/1/estado`, () => HttpResponse.json(
        { code: 'PRECIO_FINAL_REQUERIDO', message: 'Para marcar la orden como abandonada confirmá el precio final (puede ser 0).' },
        { status: 409 },
      )),
    );
    const { result } = setup();

    act(() => result.current.mutate({ id: 1, estado: 'ABANDONADO' }));

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(showError).toHaveBeenLastCalledWith(expect.stringMatching(/abandonar.*precio final/s));
  });

  it('TOTAL_MENOR_QUE_COBRADO muestra el mensaje del backend', async () => {
    const mensaje = 'El total no puede quedar por debajo de lo ya cobrado ($ 25.000).';
    server.use(
      http.patch(`${API}/reparaciones/1/estado`, () => HttpResponse.json(
        { code: 'TOTAL_MENOR_QUE_COBRADO', message: mensaje },
        { status: 409 },
      )),
    );
    const { result } = setup();

    act(() => result.current.mutate({ id: 1, estado: 'CANCELADO', precioFinal: 0 }));

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(showError).toHaveBeenLastCalledWith(mensaje);
  });

  it('cancelar refresca los cobros de la orden: el total cambió', async () => {
    server.use(
      http.patch(`${API}/reparaciones/1/estado`, () => HttpResponse.json({ ...baseRep, estado: 'CANCELADO', precioFinal: 0 })),
    );
    const { result, invalidate } = setup();

    act(() => result.current.mutate({ id: 1, estado: 'CANCELADO', precioFinal: 0 }));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['cobros', 1] });
  });
});
