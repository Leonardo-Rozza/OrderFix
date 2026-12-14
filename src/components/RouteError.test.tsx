import { render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as Sentry from '@sentry/react';
import { RouteError } from './RouteError';

vi.mock('@sentry/react', () => ({ captureException: vi.fn() }));

const staleChunk = () => new TypeError('Failed to fetch dynamically imported module: https://app.test/assets/Page-abc.js');

const renderError = (error: unknown) => {
  const router = createMemoryRouter([{
    path: '/',
    loader: () => { throw error; },
    element: <p>OK</p>,
    errorElement: <RouteError />,
  }]);
  render(<RouterProvider router={router} />);
  // El loader falla de forma asíncrona y RouteError actúa en un efecto: recarga o reporta a Sentry.
  // Esperamos ese efecto, no solo el estado del router; si no, una corrida lenta afirma antes de tiempo.
  return waitFor(() => {
    expect(router.state.errors).not.toBeNull();
    expect(reload.mock.calls.length + vi.mocked(Sentry.captureException).mock.calls.length).toBeGreaterThan(0);
  });
};

const reload = vi.fn();
const setOnline = (online: boolean) => Object.defineProperty(navigator, 'onLine', { value: online, configurable: true });

beforeEach(() => {
  reload.mockReset();
  sessionStorage.clear();
  setOnline(true);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  Object.defineProperty(window, 'location', { value: { ...window.location, reload }, configurable: true });
});
afterEach(() => setOnline(true));

describe('RouteError — chunks viejos tras un deploy', () => {
  it.each([
    'Failed to fetch dynamically imported module: /a.js',
    'error loading dynamically imported module: /a.js',
    'Importing a module script failed.',
    "'text/html' is not a valid JavaScript MIME type.",
    'Unable to preload CSS for /assets/a.css',
  ])('la primera vez recarga una sola vez y no lo reporta (%s)', async (message) => {
    await renderError(new TypeError(message));
    expect(reload).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.queryByText('Algo salió mal')).not.toBeInTheDocument();
    expect(Sentry.captureException).not.toHaveBeenCalled();
  });

  it('la segunda vez dentro de la ventana muestra la pantalla con un mensaje claro y sin detalle técnico', async () => {
    sessionStorage.setItem('ordenfix:chunk-reload', String(Date.now() - 5_000));
    await renderError(staleChunk());
    expect(reload).not.toHaveBeenCalled();
    expect(screen.getByText(/Revisá tu conexión/)).toBeInTheDocument();
    expect(screen.queryByText(/dynamically imported/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
    expect(Sentry.captureException).toHaveBeenCalledTimes(1);
  });

  it('recarga de nuevo cuando la marca anterior ya salió de la ventana', async () => {
    sessionStorage.setItem('ordenfix:chunk-reload', String(Date.now() - 10 * 60_000));
    await renderError(staleChunk());
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('sin conexión no recarga y muestra la pantalla', async () => {
    setOnline(false);
    await renderError(staleChunk());
    expect(reload).not.toHaveBeenCalled();
    expect(screen.getByText(/Revisá tu conexión/)).toBeInTheDocument();
  });

  it('si sessionStorage falla no recarga automáticamente (no puede garantizar que no haya bucle)', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('denied'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('denied'); });
    await renderError(staleChunk());
    expect(reload).not.toHaveBeenCalled();
    expect(screen.getByText(/Revisá tu conexión/)).toBeInTheDocument();
  });

  it('un error normal queda igual: detalle visible, reportado y sin recarga', async () => {
    await renderError(new Error('Boom de render'));
    expect(reload).not.toHaveBeenCalled();
    expect(screen.getByText('Algo salió mal')).toBeInTheDocument();
    expect(screen.getByText('Boom de render')).toBeInTheDocument();
    expect(Sentry.captureException).toHaveBeenCalledTimes(1);
  });
});
