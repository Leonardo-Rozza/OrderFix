import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { authStore } from '../store/auth.store';
import { API, server } from '../test/server';
import { RegisterPage } from './RegisterPage';

vi.mock('../utils/toast', async (original) => ({
  ...await original<typeof import('../utils/toast')>(), showError: vi.fn(), showSuccess: vi.fn(),
}));

const doc = (id: number, tipo: 'TERMINOS' | 'PRIVACIDAD') => ({
  id, tipo, version: '1.0', titulo: tipo === 'TERMINOS' ? 'Términos y Condiciones' : 'Política de Privacidad',
  sha256: 'a'.repeat(64), publicadoEn: '2026-12-11T12:00:00Z', contenido: '# Texto',
});
const published = [doc(7, 'TERMINOS'), doc(8, 'PRIVACIDAD')];
const registration = { nombreTaller: 'Taller Ana', nombreAdmin: 'Ana', email: 'ana@test.com', password: 'password-secreto' };
const success = () => HttpResponse.json({ token: 'sesion-nueva', type: 'Bearer', email: registration.email, emailVerificado: true }, { status: 201 });
const documents = (list: unknown[]) => server.use(http.get(`${API}/legales/documentos`, () => HttpResponse.json(list)));
const captureRegister = () => {
  const bodies: Record<string, unknown>[] = [];
  server.use(http.post(`${API}/auth/register`, async ({ request }) => {
    bodies.push(await request.json() as Record<string, unknown>);
    return success();
  }));
  return bodies;
};

const renderPage = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>
    <MemoryRouter initialEntries={['/register']}><Routes>
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/dashboard" element={<h1>Taller abierto</h1>} />
      <Route path="/login" element={<h1>Iniciar sesión</h1>} />
    </Routes></MemoryRouter>
  </QueryClientProvider>);
};
const fill = async () => {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Nombre del taller'), registration.nombreTaller);
  await user.type(screen.getByLabelText('Tu nombre'), registration.nombreAdmin);
  await user.type(screen.getByLabelText('Email'), registration.email);
  await user.type(screen.getByLabelText('Contraseña'), registration.password);
  return user;
};
const submit = (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole('button', { name: 'Crear taller' }));

beforeEach(() => authStore.getState().logout());
afterEach(() => focusManager.setFocused(undefined));

describe('registro', () => {
  it('without published documents it registers exactly as before: no checkbox, same payload', async () => {
    documents([]);
    const bodies = captureRegister();
    renderPage();
    const user = await fill();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Crear taller' })).toBeEnabled());
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    await submit(user);
    expect(await screen.findByText('Taller abierto')).toBeInTheDocument();
    expect(bodies).toEqual([registration]);
  });

  it('with published documents it shows an unchecked required checkbox with links in a new tab', async () => {
    documents(published);
    const bodies = captureRegister();
    renderPage();
    const user = await fill();
    // jsdom drops the space that starts the second document; browsers keep it.
    const checkbox = await screen.findByRole('checkbox', { name: /Acepto los Términos y Condiciones ?y la Política de Privacidad/ });
    expect(checkbox).not.toBeChecked();
    const field = checkbox.parentElement!;
    const terms = within(field).getByRole('link', { name: 'Términos y Condiciones' });
    expect(terms).toHaveAttribute('href', '/terminos');
    expect(terms).toHaveAttribute('target', '_blank');
    expect(terms).toHaveAttribute('rel', expect.stringContaining('noopener'));
    expect(within(field).getByRole('link', { name: 'Política de Privacidad' })).toHaveAttribute('href', '/privacidad');
    // The checkbox already links both: no second pair of links at the bottom.
    expect(screen.queryByRole('navigation', { name: 'Documentos legales' })).not.toBeInTheDocument();

    await submit(user);
    expect(await screen.findByRole('alert', { name: '' })).toBeDefined();
    expect(screen.getByText(/Tenés que aceptar/)).toBeInTheDocument();
    expect(bodies).toEqual([]);

    await user.click(checkbox);
    await submit(user);
    expect(await screen.findByText('Taller abierto')).toBeInTheDocument();
    expect(bodies).toEqual([{ ...registration, documentosAceptados: [7, 8] }]);
  });

  it('blocks submit with a retry when the documents cannot be loaded, then recovers', async () => {
    let calls = 0;
    server.use(http.get(`${API}/legales/documentos`, () => {
      calls += 1;
      return calls === 1 ? new HttpResponse(null, { status: 500 }) : HttpResponse.json(published);
    }));
    const bodies = captureRegister();
    renderPage();
    const user = await fill();
    expect(await screen.findByText(/No pudimos cargar los documentos legales/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Crear taller' })).toBeDisabled();
    expect(bodies).toEqual([]);
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('checkbox')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Crear taller' })).toBeEnabled();
  });

  it('on 409 outdated documents it refetches, unchecks, explains and keeps the form data', async () => {
    let listCalls = 0;
    server.use(
      http.get(`${API}/legales/documentos`, () => {
        listCalls += 1;
        return HttpResponse.json(listCalls === 1 ? published : [doc(9, 'TERMINOS'), doc(8, 'PRIVACIDAD')]);
      }),
      http.post(`${API}/auth/register`, async ({ request }) => {
        const body = await request.json() as { documentosAceptados?: number[] };
        return body.documentosAceptados?.includes(9)
          ? success()
          : HttpResponse.json({ status: 409, code: 'DOCUMENTOS_LEGALES_DESACTUALIZADOS', message: 'Desactualizados' }, { status: 409 });
      }),
    );
    renderPage();
    const user = await fill();
    await user.click(await screen.findByRole('checkbox'));
    await submit(user);
    expect(await screen.findByText(/Actualizamos los documentos legales/)).toBeInTheDocument();
    await waitFor(() => expect(listCalls).toBe(2));
    await waitFor(() => expect(screen.getByRole('checkbox')).not.toBeChecked());
    expect(screen.getByLabelText('Nombre del taller')).toHaveValue(registration.nombreTaller);
    expect(screen.getByLabelText('Email')).toHaveValue(registration.email);

    await user.click(screen.getByRole('checkbox'));
    await submit(user);
    expect(await screen.findByText('Taller abierto')).toBeInTheDocument();
  });

  it('unchecks when a background refetch brings a version the user has not accepted', async () => {
    let list = published;
    server.use(http.get(`${API}/legales/documentos`, () => HttpResponse.json(list)));
    const bodies = captureRegister();
    renderPage();
    const user = await fill();
    await user.click(await screen.findByRole('checkbox'));
    expect(screen.getByRole('checkbox')).toBeChecked();

    list = [doc(9, 'TERMINOS'), doc(8, 'PRIVACIDAD')];
    focusManager.setFocused(false);
    focusManager.setFocused(true);
    await waitFor(() => expect(screen.getByRole('checkbox')).not.toBeChecked());
    await submit(user);
    expect(screen.getByText(/Tenés que aceptar/)).toBeInTheDocument();
    expect(bodies).toEqual([]);

    await user.click(screen.getByRole('checkbox'));
    await submit(user);
    expect(await screen.findByText('Taller abierto')).toBeInTheDocument();
    expect(bodies).toEqual([{ ...registration, documentosAceptados: [9, 8] }]);
  });

  it.each([[403], [404]])('registers as before when an older backend answers %s for the documents', async (status) => {
    server.use(http.get(`${API}/legales/documentos`, () => new HttpResponse(null, { status })));
    const bodies = captureRegister();
    renderPage();
    const user = await fill();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Crear taller' })).toBeEnabled());
    await submit(user);
    expect(await screen.findByText('Taller abierto')).toBeInTheDocument();
    expect(bodies).toEqual([registration]);
  });

  it('explains the failure when the backend requires consent but the documents cannot be read', async () => {
    server.use(
      http.get(`${API}/legales/documentos`, () => new HttpResponse(null, { status: 403 })),
      http.post(`${API}/auth/register`, () => HttpResponse.json(
        { status: 409, code: 'DOCUMENTOS_LEGALES_DESACTUALIZADOS', message: 'Desactualizados' }, { status: 409 })),
    );
    renderPage();
    const user = await fill();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Crear taller' })).toBeEnabled());
    await submit(user);
    expect(await screen.findByRole('alert')).toHaveTextContent(/No pudimos cargar los documentos legales/);
    expect(screen.getByLabelText('Email')).toHaveValue(registration.email);
  });

  it('links to the published documents in the footer and hides them when nothing is published', async () => {
    documents(published);
    const first = renderPage();
    expect(await screen.findAllByRole('link', { name: 'Términos y Condiciones' })).not.toHaveLength(0);
    first.unmount();
    documents([]);
    renderPage();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Crear taller' })).toBeEnabled());
    expect(screen.queryByRole('link', { name: /Términos/ })).not.toBeInTheDocument();
  });

  it('rejects a password over 72 bytes before sending it', async () => {
    documents([]);
    const bodies = captureRegister();
    renderPage();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Nombre del taller'), registration.nombreTaller);
    await user.type(screen.getByLabelText('Tu nombre'), registration.nombreAdmin);
    await user.type(screen.getByLabelText('Email'), registration.email);
    await user.type(screen.getByLabelText('Contraseña'), 'ñ'.repeat(40));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Crear taller' })).toBeEnabled());
    await submit(user);
    expect(await screen.findByText('Usá hasta 72 caracteres sin acentos ni emojis.')).toBeInTheDocument();
    expect(bodies).toEqual([]);
  });
});
