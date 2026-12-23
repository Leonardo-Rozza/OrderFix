import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { server } from '../test/server';
import { recargarPagina, resetVersionNueva } from '../lib/versionNueva';
import { VersionNuevaBanner } from './VersionNuevaBanner';

vi.mock('../lib/versionNueva', async (original) => ({
  ...await original<typeof import('../lib/versionNueva')>(), recargarPagina: vi.fn(),
}));

const MINUTO = 60_000;
const pagina = (archivo: string) => `<html><head><link rel="modulepreload" href="/assets/index-otro.js"><script type="module" crossorigin src="/assets/${archivo}"></script></head></html>`;
let pedidos = 0;
const publicada = (respuesta: () => Response) => server.use(http.get('*/login', () => { pedidos += 1; return respuesta(); }));

const cargarCon = (archivo: string | null) => {
  if (!archivo) return;
  const script = document.createElement('script');
  script.type = 'module';
  script.dataset.prueba = 'version';
  script.setAttribute('src', `/assets/${archivo}`);
  document.head.append(script);
};

const visible = (estado: 'visible' | 'hidden') => {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(estado);
  document.dispatchEvent(new Event('visibilitychange'));
};
const volverDespuesDe = async (ms: number) => {
  visible('hidden');
  vi.setSystemTime(Date.now() + ms);
  visible('visible');
  await act(async () => { await vi.waitFor(() => undefined); await new Promise((resolve) => setTimeout(resolve, 60)); });
};
const aviso = () => screen.queryByText('Hay una versión nueva de OrdenFix');

describe('VersionNuevaBanner', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    pedidos = 0;
    resetVersionNueva();
  });
  afterEach(() => {
    document.querySelectorAll('[data-prueba="version"]').forEach((node) => node.remove());
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('avisa al volver a la app si se publicó otra versión, y solo actualiza cuando lo piden', async () => {
    cargarCon('index-vieja.js');
    publicada(() => HttpResponse.html(pagina('index-nueva.js')));
    render(<VersionNuevaBanner />);
    expect(aviso()).not.toBeInTheDocument();

    await volverDespuesDe(10 * MINUTO);
    expect(await screen.findByText('Hay una versión nueva de OrdenFix')).toBeInTheDocument();
    expect(recargarPagina).not.toHaveBeenCalled();

    await userEvent.setup({ advanceTimers: () => undefined }).click(screen.getByRole('button', { name: 'Actualizar' }));
    expect(recargarPagina).toHaveBeenCalledTimes(1);
  });

  it('avisa también a quien deja la app abierta todo el día', async () => {
    cargarCon('index-vieja.js');
    publicada(() => HttpResponse.html(pagina('index-nueva.js')));
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    render(<VersionNuevaBanner />);
    act(() => { vi.advanceTimersByTime(31 * MINUTO); });
    expect(await screen.findByText('Hay una versión nueva de OrdenFix')).toBeInTheDocument();
  });

  it('con la misma versión no dice nada, y no pregunta en cada cambio de pestaña', async () => {
    cargarCon('index-actual.js');
    publicada(() => HttpResponse.html(pagina('index-actual.js')));
    render(<VersionNuevaBanner />);
    await volverDespuesDe(MINUTO);
    expect(pedidos).toBe(0);
    await volverDespuesDe(10 * MINUTO);
    await volverDespuesDe(MINUTO);
    expect(pedidos).toBe(1);
    expect(aviso()).not.toBeInTheDocument();
  });

  it.each([
    ['sin conexión', () => HttpResponse.error()],
    ['un error del sitio', () => new HttpResponse('caído', { status: 503 })],
    ['una página que no es la app', () => HttpResponse.html('<html>otra cosa</html>')],
  ])('%s no se confunde con una versión nueva', async (_caso, respuesta) => {
    cargarCon('index-vieja.js');
    publicada(respuesta);
    render(<VersionNuevaBanner />);
    await volverDespuesDe(10 * MINUTO);
    expect(pedidos).toBe(1);
    expect(aviso()).not.toBeInTheDocument();
  });

  it('en desarrollo no pregunta', async () => {
    cargarCon(null);
    publicada(() => HttpResponse.html(pagina('index-nueva.js')));
    render(<VersionNuevaBanner />);
    await volverDespuesDe(10 * MINUTO);
    expect(pedidos).toBe(0);
  });
});
