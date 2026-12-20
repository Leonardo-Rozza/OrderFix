import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { API, server } from '../../../test/server';
import { showError } from '../../../utils/toast';
import { useDeshacerAvisoMutation, useRegistrarAvisoMutation } from './avisos.mutations';

vi.mock('../../../utils/toast', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../../utils/toast')>();
  return { ...original, showError: vi.fn(), showSuccess: vi.fn() };
});

const registrado = {
  aviso: { id: 5, estado: 'COMPLETADO', canal: 'WHATSAPP', fecha: '2026-12-19T14:30:00', usuario: 'Juan Pérez' },
  whatsapp: { url: 'https://wa.me/5491122334455?text=Hola', telefono: '5491122334455', mensaje: 'Hola', linkSeguimiento: 'x' },
};

const setup = <T,>(hook: () => T) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const invalidatedKeys = () => invalidate.mock.calls.map(([filters]) => filters?.queryKey);
  return { ...renderHook(hook, { wrapper }), invalidatedKeys };
};

describe('avisos al cliente — mutaciones', () => {
  it('registra con el canal pedido y refresca pendientes, Inicio y el detalle de esa reparación', async () => {
    let body: unknown;
    server.use(http.post(`${API}/reparaciones/7/avisos`, async ({ request }) => {
      body = await request.json();
      return HttpResponse.json(registrado, { status: 201 });
    }));
    const { result, invalidatedKeys } = setup(useRegistrarAvisoMutation);
    const ventana = { location: { href: '' }, close: vi.fn() } as unknown as Window;

    let respuesta: unknown;
    await act(async () => {
      respuesta = await result.current.mutateAsync({ reparacionId: 7, canal: 'WHATSAPP', ventana });
    });

    expect(body).toEqual({ canal: 'WHATSAPP' });
    expect(respuesta).toEqual(registrado);
    expect(invalidatedKeys()).toEqual(expect.arrayContaining([
      ['reparaciones', 'avisos'],
      ['dashboard'],
      ['reparacion', 7],
    ]));
  });

  it('abre WhatsApp en la pestaña apenas llega la URL, sin esperar los refrescos', async () => {
    server.use(http.post(`${API}/reparaciones/7/avisos`, () => HttpResponse.json(registrado, { status: 201 })));
    const ventana = { location: { href: '' }, close: vi.fn() } as unknown as Window;
    const { result } = setup(useRegistrarAvisoMutation);

    await act(async () => {
      await result.current.mutateAsync({ reparacionId: 7, canal: 'WHATSAPP', ventana });
    });

    expect(ventana.location.href).toBe(registrado.whatsapp.url);
    expect(ventana.close).not.toHaveBeenCalled();
  });

  it('cierra la pestaña vacía si no se pudo registrar', async () => {
    server.use(http.post(`${API}/reparaciones/7/avisos`, () =>
      HttpResponse.json({ status: 500, code: 'ERROR_INTERNO', message: 'x' }, { status: 500 })));
    const ventana = { location: { href: '' }, close: vi.fn() } as unknown as Window;
    const { result } = setup(useRegistrarAvisoMutation);

    await act(async () => {
      await expect(result.current.mutateAsync({ reparacionId: 7, canal: 'WHATSAPP', ventana })).rejects.toBeTruthy();
    });

    expect(ventana.close).toHaveBeenCalled();
    expect(ventana.location.href).toBe('');
  });

  it('a mano no abre nada', async () => {
    server.use(http.post(`${API}/reparaciones/7/avisos`, () =>
      HttpResponse.json({ aviso: { ...registrado.aviso, canal: 'MANUAL' }, whatsapp: null }, { status: 201 })));
    const ventana = { location: { href: '' }, close: vi.fn() } as unknown as Window;
    const { result } = setup(useRegistrarAvisoMutation);

    await act(async () => {
      await result.current.mutateAsync({ reparacionId: 7, canal: 'MANUAL', ventana });
    });

    expect(ventana.location.href).toBe('');
  });

  it('deshace con DELETE y refresca lo mismo', async () => {
    let llamado = false;
    server.use(http.delete(`${API}/reparaciones/7/avisos/5`, () => {
      llamado = true;
      return new HttpResponse(null, { status: 204 });
    }));
    const { result, invalidatedKeys } = setup(useDeshacerAvisoMutation);

    await act(async () => {
      await result.current.mutateAsync({ reparacionId: 7, avisoId: 5 });
    });

    expect(llamado).toBe(true);
    expect(invalidatedKeys()).toEqual(expect.arrayContaining([
      ['reparaciones', 'avisos'],
      ['dashboard'],
      ['reparacion', 7],
    ]));
  });

  it('un cliente sin teléfono muestra el motivo y no refresca nada', async () => {
    server.use(http.post(`${API}/reparaciones/7/avisos`, () =>
      HttpResponse.json({ status: 409, code: 'CLIENTE_SIN_TELEFONO', message: 'x' }, { status: 409 })));
    const { result, invalidatedKeys } = setup(useRegistrarAvisoMutation);

    await act(async () => {
      await expect(result.current.mutateAsync({ reparacionId: 7, canal: 'MANUAL' })).rejects.toBeTruthy();
    });

    expect(showError).toHaveBeenCalledWith(expect.stringContaining('no tiene teléfono'));
    expect(invalidatedKeys()).toEqual([]);
  });
});
