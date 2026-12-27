import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AccountProfileContext } from '../router/accountProfile';
import { authStore } from '../store/auth.store';
import { API, server } from '../test/server';
import type { Perfil } from '../types';
import { LegalReacceptanceGate } from './LegalReacceptanceGate';

const doc = (id: number, tipo: 'TERMINOS' | 'PRIVACIDAD') => ({
  id, tipo, version: '2.0', titulo: tipo === 'TERMINOS' ? 'Términos y Condiciones' : 'Política de Privacidad',
  sha256: 'a'.repeat(64), publicadoEn: '2026-12-11T12:00:00Z', contenido: '# Texto',
});
const profile = (acceso: 'OPERATIVE' | 'RESTRICTED'): Perfil => ({
  accesoTaller: acceso,
  usuario: { id: 1, username: 'Ana', email: 'ana@test.com', role: 'ADMIN', emailVerificado: true },
  taller: { id: 1, nombre: 'Taller', telefono: null },
});
const acceptance = (documentoId: number) => ({
  id: documentoId, documentoId, tipo: 'TERMINOS', version: '2.0', titulo: 'T', sha256: 'a'.repeat(64),
  contexto: 'REACEPTACION', aceptadoEn: '2026-12-11T13:00:00Z',
});

const renderGate = (acceso: 'OPERATIVE' | 'RESTRICTED' = 'OPERATIVE') => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>
    <AccountProfileContext value={profile(acceso)}>
      <LegalReacceptanceGate><h1>Contenido del taller</h1></LegalReacceptanceGate>
    </AccountProfileContext>
  </QueryClientProvider>);
};

beforeEach(() => authStore.setState({ token: 'tok', email: 'ana@test.com', isAuthenticated: true }));

afterEach(() => focusManager.setFocused(undefined));

describe('LegalReacceptanceGate', () => {
  it('blocks with the pending documents, requires the checkbox, accepts and disappears', async () => {
    let pending = [doc(7, 'TERMINOS'), doc(8, 'PRIVACIDAD')];
    let body: unknown;
    server.use(
      http.get(`${API}/legales/pendientes`, () => HttpResponse.json(pending)),
      http.post(`${API}/legales/aceptaciones`, async ({ request }) => {
        body = await request.json();
        pending = [];
        return HttpResponse.json([acceptance(7), acceptance(8)]);
      }),
    );
    renderGate();
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveAccessibleName('Términos y privacidad');
    expect(within(dialog).getByRole('link', { name: 'Términos y Condiciones' })).toHaveAttribute('href', '/terminos');
    expect(within(dialog).getByRole('link', { name: 'Términos y Condiciones' })).toHaveAttribute('target', '_blank');
    expect(within(dialog).getByRole('link', { name: 'Política de Privacidad' })).toHaveAttribute('href', '/privacidad');
    const checkbox = within(dialog).getByRole('checkbox');
    expect(checkbox).not.toBeChecked();
    const accept = within(dialog).getByRole('button', { name: 'Aceptar y continuar' });
    expect(accept).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'Cerrar sesión' })).toBeEnabled();

    await userEvent.click(checkbox);
    await userEvent.click(accept);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(body).toEqual({ documentos: [7, 8] });
    expect(screen.getByRole('heading', { name: 'Contenido del taller' })).toBeInTheDocument();
  });

  it('logs out from the gate', async () => {
    server.use(http.get(`${API}/legales/pendientes`, () => HttpResponse.json([doc(7, 'TERMINOS')])));
    renderGate();
    await userEvent.click(await screen.findByRole('button', { name: 'Cerrar sesión' }));
    expect(authStore.getState().isAuthenticated).toBe(false);
  });

  it('shows nothing when no document is pending', async () => {
    server.use(http.get(`${API}/legales/pendientes`, () => HttpResponse.json([])));
    renderGate();
    expect(await screen.findByRole('heading', { name: 'Contenido del taller' })).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('never blocks a restricted workshop and does not even ask', async () => {
    let calls = 0;
    server.use(http.get(`${API}/legales/pendientes`, () => { calls += 1; return HttpResponse.json([doc(7, 'TERMINOS')]); }));
    renderGate('RESTRICTED');
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Contenido del taller' })).toBeInTheDocument();
    expect(calls).toBe(0);
  });

  it.each([[404], [500], [403]])('fails open when the pending request answers %s', async (status) => {
    let calls = 0;
    server.use(
      http.get(`${API}/legales/pendientes`, () => { calls += 1; return new HttpResponse(null, { status }); }),
      http.get(`${API}/suscripcion`, () => HttpResponse.json({})),
      http.get(`${API}/perfil`, () => HttpResponse.json(profile('OPERATIVE'))),
    );
    renderGate();
    await waitFor(() => expect(calls).toBe(1));
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Contenido del taller' })).toBeInTheDocument();
  });

  it('fails open on a malformed pending payload', async () => {
    server.use(http.get(`${API}/legales/pendientes`, () => HttpResponse.json({ nope: true })));
    renderGate();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('on 409 it refetches the pending list, unchecks and asks to accept again', async () => {
    let pending = [doc(7, 'TERMINOS')];
    let reads = 0;
    server.use(
      http.get(`${API}/legales/pendientes`, () => { reads += 1; return HttpResponse.json(pending); }),
      http.post(`${API}/legales/aceptaciones`, async ({ request }) => {
        const { documentos } = await request.json() as { documentos: number[] };
        if (documentos.includes(7)) {
          pending = [doc(9, 'TERMINOS')];
          return HttpResponse.json({ status: 409, code: 'DOCUMENTOS_LEGALES_DESACTUALIZADOS', message: 'x' }, { status: 409 });
        }
        pending = [];
        return HttpResponse.json([acceptance(9)]);
      }),
    );
    renderGate();
    await userEvent.click(await screen.findByRole('checkbox'));
    await userEvent.click(screen.getByRole('button', { name: 'Aceptar y continuar' }));
    expect(await screen.findByText(/Actualizamos los documentos legales/)).toBeInTheDocument();
    await waitFor(() => expect(reads).toBe(2));
    await waitFor(() => expect(screen.getByRole('checkbox')).not.toBeChecked());
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('checkbox'));
    await userEvent.click(screen.getByRole('button', { name: 'Aceptar y continuar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('unchecks when a background refetch brings a version the user has not accepted', async () => {
    let pending = [doc(7, 'TERMINOS')];
    server.use(http.get(`${API}/legales/pendientes`, () => HttpResponse.json(pending)));
    renderGate();
    await userEvent.click(await screen.findByRole('checkbox'));
    expect(screen.getByRole('button', { name: 'Aceptar y continuar' })).toBeEnabled();

    pending = [doc(9, 'TERMINOS')];
    focusManager.setFocused(false);
    focusManager.setFocused(true);
    await waitFor(() => expect(screen.getByRole('checkbox')).not.toBeChecked());
    expect(screen.getByRole('button', { name: 'Aceptar y continuar' })).toBeDisabled();
  });

  it('lets a workshop that became restricted (423) through instead of trapping the user', async () => {
    server.use(
      http.get(`${API}/legales/pendientes`, () => HttpResponse.json([doc(7, 'TERMINOS')])),
      http.post(`${API}/legales/aceptaciones`, () => HttpResponse.json({ status: 423, message: 'x' }, { status: 423 })),
    );
    renderGate();
    await userEvent.click(await screen.findByRole('checkbox'));
    await userEvent.click(screen.getByRole('button', { name: 'Aceptar y continuar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('keeps the gate and explains a generic failure so the user can retry', async () => {
    server.use(
      http.get(`${API}/legales/pendientes`, () => HttpResponse.json([doc(7, 'TERMINOS')])),
      http.post(`${API}/legales/aceptaciones`, () => new HttpResponse(null, { status: 500 })),
    );
    renderGate();
    await userEvent.click(await screen.findByRole('checkbox'));
    await userEvent.click(screen.getByRole('button', { name: 'Aceptar y continuar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/No pudimos registrar tu aceptación/);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('checkbox')).toBeChecked();
  });
});
