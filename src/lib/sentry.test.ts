import * as Sentry from '@sentry/react';
import type { ErrorEvent } from '@sentry/react';
import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { authStore } from '../store/auth.store';
import { captureError, initSentry } from './sentry';

vi.mock('@sentry/react', () => ({
  init: vi.fn(),
  setUser: vi.fn(),
  setTag: vi.fn(),
  captureException: vi.fn(),
  breadcrumbsIntegration: vi.fn((options: object) => ({ name: 'Breadcrumbs', options })),
}));

const trackingCode = 'synthetic-tracking-secret-42';
const token = (claims: object) => `x.${btoa(JSON.stringify(claims))}.y`;

const iniciar = () => {
  initSentry();
  return vi.mocked(Sentry.init).mock.calls.at(-1)![0]!;
};
type Opciones = ReturnType<typeof iniciar>;
const enviar = (options: Opciones, event: object, originalException?: unknown) =>
  options.beforeSend!(event as ErrorEvent, { originalException }) as ErrorEvent | null;

const errorHttp = (status: number | undefined, url: string, headers: Record<string, string> = {}, method = 'get') => {
  const config = { url, method, headers: new AxiosHeaders({ Authorization: 'Bearer token-crudo' }), data: '{"nombre":"Juana"}' };
  const response = status === undefined ? undefined
    : { status, statusText: '', data: { mensaje: 'Juana' }, headers, config } as AxiosResponse;
  return new AxiosError(status ? `Request failed with status code ${status}` : 'Network Error', 'ERR', config, {}, response);
};
const ultimo = () => {
  const [error, context] = vi.mocked(Sentry.captureException).mock.calls.at(-1)!;
  return { error: error as Error, context: context as { tags?: Record<string, string>; fingerprint?: string[] } };
};

beforeEach(() => {
  vi.stubEnv('VITE_SENTRY_DSN', 'https://synthetic@telemetry.invalid/1');
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
  vi.restoreAllMocks();
  authStore.getState().logout();
  document.head.querySelector('meta[name="app-version"]')?.remove();
});

describe('initSentry', () => {
  it('sin dirección no inicia nada', () => {
    vi.stubEnv('VITE_SENTRY_DSN', '');
    initSentry();
    expect(Sentry.init).not.toHaveBeenCalled();
    expect(Sentry.setUser).not.toHaveBeenCalled();
  });

  it('identifica la sesión por el número de taller, nunca por el email', () => {
    authStore.setState({ token: token({ sub: 'juana@correo.com', tallerId: 12 }), email: 'juana@correo.com', isAuthenticated: true });
    iniciar();
    expect(Sentry.setUser).toHaveBeenLastCalledWith({ id: 'taller-12' });
    expect(Sentry.setTag).toHaveBeenLastCalledWith('workshopId', '12');
    authStore.getState().logout();
    expect(Sentry.setUser).toHaveBeenLastCalledWith(null);
    expect(Sentry.setTag).toHaveBeenLastCalledWith('workshopId', undefined);
    expect(JSON.stringify([vi.mocked(Sentry.setUser).mock.calls, vi.mocked(Sentry.setTag).mock.calls])).not.toContain('juana');
  });

  it('informa la versión publicada y no mide navegación ni visitas', () => {
    document.head.insertAdjacentHTML('beforeend', '<meta name="app-version" content="6612f48">');
    const options = iniciar();
    expect(options.release).toBe('ordenfix-web@6612f48');
    expect(options.sendDefaultPii).toBe(false);
    expect(options).not.toHaveProperty('tracesSampleRate');

    const elegir = options.integrations as (defaults: { name: string }[]) => { name: string; options?: object }[];
    const elegidas = elegir([{ name: 'BrowserSession' }, { name: 'Breadcrumbs' }, { name: 'GlobalHandlers' }, { name: 'Dedupe' }]);
    expect(elegidas.map(({ name }) => name)).toEqual(['GlobalHandlers', 'Dedupe', 'Breadcrumbs']);
    // Los clics llevan la etiqueta del botón, que puede nombrar a un cliente; la consola, cualquier cosa.
    expect(elegidas.at(-1)!.options).toMatchObject({ dom: false, console: false });
  });

  it('envía solo lo necesario del evento', () => {
    const evento = enviar(iniciar(), {
      message: `codigoSeguimiento=${trackingCode}`,
      request: {
        url: `https://www.orden-fix.com.ar/seguimiento/${trackingCode}?q=Juana`,
        headers: { Referer: 'https://www.orden-fix.com.ar/clientes?q=Juana', 'User-Agent': 'Safari' },
        cookies: { sesion: 'abc' }, data: 'Juana', query_string: 'q=Juana',
      },
      extra: { __serialized__: { nombre: 'Juana' } },
      user: { id: 'taller-12', email: 'juana@correo.com', ip_address: '1.2.3.4' },
      breadcrumbs: [{ category: 'xhr', data: { url: '/clientes?q=Juana', status_code: 500 } }],
      exception: { values: [{ type: 'Error', value: 'Boom' }] },
    })!;
    expect(JSON.stringify(evento)).not.toMatch(/Juana|juana|abc|1\.2\.3\.4|synthetic/);
    expect(evento.request).toEqual({
      url: 'https://www.orden-fix.com.ar/seguimiento/[Filtered]?q=[Filtered]', headers: { 'User-Agent': 'Safari' },
    });
    expect(evento.user).toEqual({ id: 'taller-12' });
    expect(evento.breadcrumbs![0].data!.status_code).toBe(500);
    expect(evento.exception!.values![0].value).toBe('Boom');
  });

  it('filtra también lo que se anota antes de la falla', () => {
    const limpia = iniciar().beforeBreadcrumb!({ category: 'navigation', data: { to: `/seguimiento/${trackingCode}` } }, {});
    expect(JSON.stringify(limpia)).not.toContain(trackingCode);
  });

  it('no repite los errores HTTP: ya los informa el interceptor', () => {
    const options = iniciar();
    expect(enviar(options, { message: 'x' }, errorHttp(500, '/clientes'))).toBeNull();
    expect(enviar(options, { message: 'x' }, errorHttp(404, '/clientes'))).toBeNull();
    expect(enviar(options, { message: 'x' }, new Error('otro'))).not.toBeNull();
  });

  it('una falla que se repite no gasta el cupo del mes, y vuelve a avisar a la hora siguiente', () => {
    vi.useFakeTimers();
    const options = iniciar();
    const boom = () => enviar(options, { exception: { values: [{ type: 'Error', value: 'Boom' }] } });
    const cuantas = (veces: number, probar: () => unknown) => Array.from({ length: veces }, probar).filter(Boolean).length;
    expect(cuantas(50, boom)).toBe(3);
    let numero = 0;
    const distinta = () => enviar(options, { exception: { values: [{ type: 'Error', value: `Falla ${numero++}` }] } });
    expect(cuantas(50, distinta)).toBe(17);
    vi.advanceTimersByTime(3_600_000);
    expect(cuantas(50, boom)).toBe(3);
  });
});

describe('captureError', () => {
  it('une una falla del servidor con su registro por el código de ayuda', () => {
    initSentry();
    captureError(errorHttp(503, '/reparaciones/1042/fotos/9f3c-ab?q=Juana', { 'x-support-code': 'K7QM-2XRP' }, 'post'));
    const { error, context } = ultimo();
    expect(error.name).toBe('HttpError');
    // La librería saltea el encabezado del error solo si dice "Error: "; si no, lee la ruta como un archivo.
    expect(error.stack!.split('\n')[0]).toMatch(/\S*Error: /);
    expect(error.message).toBe('503 en POST /reparaciones/*/fotos/*');
    expect(error).not.toHaveProperty('config');
    expect(context.tags).toEqual({ status: '503', ruta: 'POST /reparaciones/*/fotos/*', supportCode: 'K7QM-2XRP' });
    expect(context.fingerprint).toEqual(['http', '503', 'POST /reparaciones/*/fotos/*']);
  });

  it('un corte de internet se avisa una sola vez, y nunca si el equipo está sin conexión', () => {
    initSentry();
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    captureError(errorHttp(undefined, '/clientes'));
    expect(Sentry.captureException).not.toHaveBeenCalled();

    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    captureError(errorHttp(undefined, '/clientes'));
    captureError(errorHttp(undefined, '/ventas'));
    expect(Sentry.captureException).toHaveBeenCalledTimes(1);
    expect(ultimo().error.message).toBe('Sin respuesta del servidor');
    expect(ultimo().context.fingerprint).toEqual(['http', 'sin-respuesta']);
  });

  it('los rechazos esperados no se informan', () => {
    captureError(errorHttp(409, '/clientes'));
    expect(Sentry.captureException).not.toHaveBeenCalled();
  });

  it('informa cualquier otro error sin el código de seguimiento', () => {
    captureError(new Error(`Request failed for /seguimiento/${trackingCode}`));
    expect(ultimo().error.message).toBe('Request failed for /seguimiento/[Filtered]');
  });
});
