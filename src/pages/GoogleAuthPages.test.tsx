import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { authStore } from '../store/auth.store';
import { API, server } from '../test/server';
import { installFakeGoogle, uninstallFakeGoogle } from '../test/fakeGoogleIdentity';
import { LoginPage } from './LoginPage';
import { RegisterPage } from './RegisterPage';

vi.mock('../utils/toast', async (original) => ({
  ...await original<typeof import('../utils/toast')>(), showError: vi.fn(), showSuccess: vi.fn(),
}));

const doc = (id: number, tipo: 'TERMINOS' | 'PRIVACIDAD') => ({
  id, tipo, version: '1.0', titulo: tipo === 'TERMINOS' ? 'Términos y Condiciones' : 'Política de Privacidad',
  sha256: 'a'.repeat(64), publicadoEn: '2026-12-11T12:00:00Z', contenido: '# Texto',
});
const session = { estado: 'SESION', token: 'sesion-google', type: 'Bearer', email: 'ana@gmail.com', emailVerificado: true };
const pendingBody = { estado: 'REGISTRO_PENDIENTE', email: 'ana@gmail.com', nombreSugerido: 'Ana Pérez' };

let fake: ReturnType<typeof installFakeGoogle>;
const google = (handler: (body: Record<string, unknown>) => Response | Promise<Response>) => {
  const bodies: Record<string, unknown>[] = [];
  server.use(http.post(`${API}/auth/google`, async ({ request }) => {
    const body = await request.json() as Record<string, unknown>;
    bodies.push(body);
    return handler(body);
  }));
  return bodies;
};
const mount = (page: 'login' | 'register') => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>
    <MemoryRouter initialEntries={[`/${page}`]}><Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/dashboard" element={<h1>Taller abierto</h1>} />
    </Routes></MemoryRouter>
  </QueryClientProvider>);
};
const pressGoogle = async () => userEvent.click(await screen.findByRole('button', { name: 'Continuar con Google' }));

beforeEach(() => {
  fake = installFakeGoogle();
  authStore.getState().logout();
  server.use(http.get(`${API}/legales/documentos`, () => HttpResponse.json([doc(7, 'TERMINOS'), doc(8, 'PRIVACIDAD')])));
});
afterEach(uninstallFakeGoogle);

describe.each(['login', 'register'] as const)('Continuar con Google en %s', (page) => {
  it('abre la sesión y entra al taller', async () => {
    google(() => HttpResponse.json(session));
    mount(page);
    await pressGoogle();
    expect(await screen.findByRole('heading', { name: 'Taller abierto' })).toBeVisible();
    expect(authStore.getState()).toMatchObject({ token: 'sesion-google', email: 'ana@gmail.com', isAuthenticated: true });
  });

  it('manda sólo la credencial en el primer paso', async () => {
    const bodies = google(() => HttpResponse.json(session));
    mount(page);
    await pressGoogle();
    await screen.findByRole('heading', { name: 'Taller abierto' });
    expect(bodies).toEqual([{ accessToken: 'token-google-1' }]);
  });

  it.each([
    ['GOOGLE_CREDENCIAL_INVALIDA', 401, 'No pudimos confirmar tu cuenta de Google. Probá de nuevo.'],
    ['INVITACION_PENDIENTE', 403, 'Aceptala desde el email'],
    ['GOOGLE_CUENTA_YA_VINCULADA', 409, 'ya está unido a otra cuenta de Google'],
    [undefined, 401, 'Si tu acceso o el taller fueron desactivados'],
    [undefined, 503, 'No pudimos entrar con Google. Probá de nuevo en un momento.'],
    ['GOOGLE_NO_RESPONDE', 503, 'Google no respondió. Probá de nuevo en un momento.'],
  ])('explica %s al lado del botón', async (code, status, text) => {
    google(() => HttpResponse.json(code ? { code } : { message: 'Usuario o contraseña incorrectos' }, { status }));
    mount(page);
    await pressGoogle();
    expect(await screen.findByRole('alert')).toHaveTextContent(text);
    expect(authStore.getState().isAuthenticated).toBe(false);
  });

  it('no avisa nada si la persona cierra la ventana de Google y no llama a la API', async () => {
    fake.outcome = 'closed';
    const bodies = google(() => HttpResponse.json(session));
    mount(page);
    await pressGoogle();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(bodies).toHaveLength(0);
    expect(await screen.findByRole('button', { name: 'Continuar con Google' })).toBeEnabled();
  });

  it('explica cómo permitir la ventana si el navegador la bloquea', async () => {
    fake.outcome = 'blocked';
    mount(page);
    await pressGoogle();
    expect(await screen.findByRole('alert')).toHaveTextContent('Tu navegador bloqueó la ventana de Google. Permití las ventanas emergentes');
  });

  it('muestra la espera cuando hay demasiados intentos', async () => {
    google(() => HttpResponse.json({}, { status: 429, headers: { 'Retry-After': '30' } }));
    mount(page);
    await pressGoogle();
    expect(await screen.findByRole('alert')).toHaveTextContent('Reintentá en');
  });

  it('no muestra el botón si Google está apagado en el build', async () => {
    vi.stubEnv('VITE_GOOGLE_AUTH_ENABLED', 'false');
    mount(page);
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('button', { name: 'Continuar con Google' })).not.toBeInTheDocument();
  });

  it('esconde el botón si la API contesta 404', async () => {
    google(() => new HttpResponse(null, { status: 404 }));
    mount(page);
    await pressGoogle();
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Continuar con Google' })).not.toBeInTheDocument());
  });
});

describe('Login: aviso del plan gratis', () => {
  it('explica que sólo entra el titular', async () => {
    google(() => HttpResponse.json({ code: 'PLAN_FREE_SOLO_TITULAR' }, { status: 403 }));
    mount('login');
    await pressGoogle();
    expect(await screen.findByRole('status')).toHaveTextContent('Tu taller volvió al plan gratis');
  });
});

describe.each(['login', 'register'] as const)('Terminá de crear tu cuenta (desde %s)', (page) => {
  const finish = async () => {
    await pressGoogle();
    return screen.findByRole('heading', { name: 'Terminá de crear tu cuenta' });
  };

  it('pide los datos del taller con el email de Google de sólo lectura y el nombre sugerido', async () => {
    google(() => HttpResponse.json(pendingBody));
    mount(page);
    await finish();
    expect(screen.getByLabelText('Cuenta de Google')).toHaveValue('ana@gmail.com');
    expect(screen.getByLabelText('Cuenta de Google')).toHaveAttribute('readonly');
    expect(screen.getByLabelText('Tu nombre')).toHaveValue('Ana Pérez');
    expect(screen.getByLabelText('Nombre del taller')).toHaveValue('');
    expect(screen.getByLabelText(/Teléfono/)).toBeVisible();
    expect(screen.queryByLabelText('Contraseña')).not.toBeInTheDocument();
  });

  it('exige el nombre del taller y la aceptación legal', async () => {
    const bodies = google(() => HttpResponse.json(pendingBody));
    mount(page);
    await finish();
    await userEvent.click(screen.getByRole('button', { name: 'Crear taller' }));
    expect(await screen.findByText('El nombre del taller es requerido')).toBeVisible();
    await userEvent.type(screen.getByLabelText('Nombre del taller'), 'Taller Ana');
    await userEvent.click(screen.getByRole('button', { name: 'Crear taller' }));
    expect(await screen.findByText('Tenés que aceptar los documentos para crear tu taller.')).toBeVisible();
    expect(bodies).toHaveLength(1);
  });

  it('crea el taller con el mismo token y entra', async () => {
    const bodies = google((body) => HttpResponse.json(body.nombreTaller ? session : pendingBody, { status: body.nombreTaller ? 201 : 200 }));
    mount(page);
    await finish();
    await userEvent.type(screen.getByLabelText('Nombre del taller'), '  Taller Ana ');
    await userEvent.type(screen.getByLabelText(/Teléfono/), '11 5555 1234');
    await userEvent.click(await screen.findByRole('checkbox', { name: /Acepto/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Crear taller' }));
    expect(await screen.findByRole('heading', { name: 'Taller abierto' })).toBeVisible();
    expect(bodies.at(-1)).toEqual({
      accessToken: 'token-google-1', nombreTaller: 'Taller Ana', nombreAdmin: 'Ana Pérez',
      telefonoTaller: '11 5555 1234', documentosAceptados: [7, 8],
    });
    expect(authStore.getState().token).toBe('sesion-google');
  });

  it('si el token venció pide tocar Google otra vez y conserva lo escrito', async () => {
    let attempts = 0;
    const bodies = google((body) => {
      if (!body.nombreTaller) return HttpResponse.json(pendingBody);
      attempts += 1;
      return attempts === 1 ? HttpResponse.json({ code: 'GOOGLE_CREDENCIAL_INVALIDA' }, { status: 401 }) : HttpResponse.json(session, { status: 201 });
    });
    mount(page);
    await finish();
    await userEvent.type(screen.getByLabelText('Nombre del taller'), 'Taller Ana');
    await userEvent.click(await screen.findByRole('checkbox', { name: /Acepto/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Crear taller' }));
    expect(await screen.findByText(/Tocá el botón de Google otra vez/)).toBeVisible();
    expect(screen.getByLabelText('Nombre del taller')).toHaveValue('Taller Ana');
    expect(screen.getByRole('button', { name: 'Crear taller' })).toBeDisabled();
    fake.token = 'token-google-2';
    await userEvent.click(await screen.findByRole('button', { name: 'Continuar con Google' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Crear taller' })).toBeEnabled());
    await userEvent.click(screen.getByRole('button', { name: 'Crear taller' }));
    expect(await screen.findByRole('heading', { name: 'Taller abierto' })).toBeVisible();
    expect(bodies.at(-1)).toMatchObject({ accessToken: 'token-google-2', nombreTaller: 'Taller Ana' });
  });

  it('si Google no responde al crear el taller avisa y conserva el token y lo escrito', async () => {
    let attempts = 0;
    const bodies = google((body) => {
      if (!body.nombreTaller) return HttpResponse.json(pendingBody);
      attempts += 1;
      return attempts === 1 ? HttpResponse.json({ code: 'GOOGLE_NO_RESPONDE' }, { status: 503 }) : HttpResponse.json(session, { status: 201 });
    });
    mount(page);
    await finish();
    await userEvent.type(screen.getByLabelText('Nombre del taller'), 'Taller Ana');
    await userEvent.click(await screen.findByRole('checkbox', { name: /Acepto/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Crear taller' }));
    expect(await screen.findByText('Google no respondió. Probá de nuevo en un momento.')).toBeVisible();
    expect(screen.getByLabelText('Nombre del taller')).toHaveValue('Taller Ana');
    expect(authStore.getState().isAuthenticated).toBe(false);
    await userEvent.click(screen.getByRole('button', { name: 'Crear taller' }));
    expect(await screen.findByRole('heading', { name: 'Taller abierto' })).toBeVisible();
    expect(bodies.at(-1)).toMatchObject({ accessToken: 'token-google-1', nombreTaller: 'Taller Ana' });
  });

  it('permite volver a elegir otra cuenta', async () => {
    google(() => HttpResponse.json(pendingBody));
    mount(page);
    await finish();
    await userEvent.click(screen.getByRole('button', { name: 'Usar otra cuenta' }));
    expect(await screen.findByRole('button', { name: 'Continuar con Google' })).toBeVisible();
  });
});
