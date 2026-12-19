import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { authStore } from '../store/auth.store';
import { IdleChunkPreload } from './IdleChunkPreload';

vi.mock('../hooks/useEmpleadosVenCaja', () => ({ useEmpleadosVenCaja: () => false }));
import { pages, type PageName } from './pages';

const b64url = (o: object) => btoa(JSON.stringify(o)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
const tokenWithRole = (role: string) => `${b64url({ alg: 'HS256' })}.${b64url({ sid: 'test-session', auth_time: 1, iat: 1, sub: 'a@a.com', role, exp: Math.floor(Date.now() / 1000) + 3600 })}.firma`;

const loaders = {} as Record<PageName, ReturnType<typeof vi.spyOn>>;
const loaded = () => (Object.keys(loaders) as PageName[]).filter((name) => loaders[name].mock.calls.length > 0).sort();

const idle = { callbacks: [] as Array<() => void>, cancel: vi.fn() };
const runIdle = () => act(() => { idle.callbacks.splice(0).forEach((callback) => callback()); });

beforeEach(() => {
  for (const name of Object.keys(pages) as PageName[]) {
    loaders[name] = vi.spyOn(pages, name).mockResolvedValue({} as never);
  }
  idle.callbacks = [];
  idle.cancel = vi.fn();
  window.requestIdleCallback = ((callback: () => void) => idle.callbacks.push(callback)) as unknown as typeof window.requestIdleCallback;
  window.cancelIdleCallback = idle.cancel as unknown as typeof window.cancelIdleCallback;
  authStore.getState().login(tokenWithRole('ROLE_USER'), 'a@a.com', true);
});
afterEach(() => {
  Object.defineProperty(navigator, 'connection', { value: undefined, configurable: true });
  authStore.getState().logout();
  vi.useRealTimers();
});

const sinFunciones = { inventario: false, cobros: false, empleadosMultiples: false };

describe('IdleChunkPreload', () => {
  it('no baja nada hasta que el navegador queda ocioso', () => {
    render(<IdleChunkPreload funciones={sinFunciones} />);
    expect(loaded()).toEqual([]);
    expect(idle.callbacks).toHaveLength(1);
  });

  it('baja los chunks de lo que el menú muestra y el detalle de reparación, sin el resto', () => {
    render(<IdleChunkPreload funciones={sinFunciones} />);
    runIdle();
    expect(loaded()).toEqual(['clientes', 'cuenta', 'dashboard', 'equipos', 'planes', 'reparacionDetalle', 'reparaciones', 'repuestos']);
  });

  it('suma Inventario, Cobros y Empleados sólo si el plan y el rol los muestran', () => {
    authStore.getState().login(tokenWithRole('ROLE_ADMIN'), 'a@a.com', true);
    render(<IdleChunkPreload funciones={{ inventario: true, cobros: true, empleadosMultiples: true }} />);
    runIdle();
    expect(loaded()).toEqual(expect.arrayContaining(['inventario', 'caja', 'ganancias', 'usuarios']));
  });

  it('un plan sin mapa de funciones no suma secciones de pago', () => {
    render(<IdleChunkPreload funciones={undefined} />);
    runIdle();
    expect(loaded()).not.toContain('inventario');
    expect(loaded()).not.toContain('caja');
  });

  it('con ahorro de datos no programa nada', () => {
    Object.defineProperty(navigator, 'connection', { value: { saveData: true }, configurable: true });
    render(<IdleChunkPreload funciones={sinFunciones} />);
    expect(idle.callbacks).toHaveLength(0);
    expect(loaded()).toEqual([]);
  });

  it('se cancela al desmontar', () => {
    const { unmount } = render(<IdleChunkPreload funciones={sinFunciones} />);
    unmount();
    expect(idle.cancel).toHaveBeenCalledTimes(1);
  });

  it('sin requestIdleCallback (Safari) usa un temporizador y también se cancela', () => {
    delete (window as { requestIdleCallback?: unknown }).requestIdleCallback;
    // Sólo setTimeout: los timers falsos por defecto también simularían requestIdleCallback.
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const first = render(<IdleChunkPreload funciones={sinFunciones} />);
    act(() => { vi.advanceTimersByTime(2_000); });
    expect(loaded()).toContain('clientes');

    for (const name of Object.keys(loaders) as PageName[]) loaders[name].mockClear();
    first.unmount();
    render(<IdleChunkPreload funciones={sinFunciones} />).unmount();
    act(() => { vi.advanceTimersByTime(10_000); });
    expect(loaded()).toEqual([]);
  });

  it('un rerender con el mismo menú no vuelve a programar la precarga', () => {
    const { rerender } = render(<IdleChunkPreload funciones={sinFunciones} />);
    rerender(<IdleChunkPreload funciones={{ ...sinFunciones }} />);
    expect(idle.callbacks).toHaveLength(1);
  });
});
