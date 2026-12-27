import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { authStore } from '../store/auth.store';
import { API, server } from '../test/server';
import { AccountLegalHistory } from './AccountLegalHistory';

const acceptance = (over: Record<string, unknown> = {}) => ({
  id: 1, documentoId: 7, tipo: 'TERMINOS', version: '1.0', titulo: 'Términos y Condiciones', sha256: 'a'.repeat(64),
  contexto: 'REGISTRO', aceptadoEn: '2026-12-11T12:30:00Z', ...over,
});

const mount = () => {
  authStore.setState({ token: 'tok', isAuthenticated: true });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><MemoryRouter><AccountLegalHistory /></MemoryRouter></QueryClientProvider>);
};

describe('AccountLegalHistory', () => {
  it('lists each acceptance with title, version, date and a link to that version', async () => {
    server.use(http.get(`${API}/legales/aceptaciones`, () => HttpResponse.json([
      acceptance({ id: 2, documentoId: 9, tipo: 'PRIVACIDAD', titulo: 'Política de Privacidad', version: '2.0', contexto: 'REACEPTACION' }),
      acceptance(),
    ])));
    const { container } = mount();
    expect(await screen.findByRole('heading', { name: 'Términos y privacidad' })).toBeInTheDocument();
    const items = await screen.findAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('Política de Privacidad');
    expect(items[0]).toHaveTextContent('versión 2.0');
    expect(items[0]).toHaveTextContent('Aceptado al ingresar');
    expect(items[1]).toHaveTextContent('Aceptado al crear la cuenta');
    expect(container.querySelectorAll('time')[1]).toHaveAttribute('datetime', '2026-12-11T12:30:00Z');
    expect(screen.getByRole('link', { name: /Política de Privacidad.*2\.0/ })).toHaveAttribute('href', '/legales/9');
    expect(screen.getByRole('link', { name: /Términos y Condiciones.*1\.0/ })).toHaveAttribute('href', '/legales/7');
    expect(screen.queryByRole('button', { name: /Siguiente|Anterior/ })).not.toBeInTheDocument();
  });

  it('says plainly when there is nothing accepted yet', async () => {
    server.use(http.get(`${API}/legales/aceptaciones`, () => HttpResponse.json([])));
    mount();
    expect(await screen.findByText(/Todavía no aceptaste documentos/)).toBeInTheDocument();
  });

  it('shows an error with retry that is not confused with an empty history', async () => {
    let calls = 0;
    server.use(http.get(`${API}/legales/aceptaciones`, () => {
      calls += 1;
      return calls === 1 ? new HttpResponse(null, { status: 500 }) : HttpResponse.json([acceptance()]);
    }));
    mount();
    expect(await screen.findByRole('alert')).toHaveTextContent(/No pudimos consultar los documentos que aceptaste/);
    expect(screen.queryByText(/Todavía no aceptaste/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('link', { name: /Términos y Condiciones/ })).toBeInTheDocument();
  });

  it('hides the whole section when the backend does not expose the history (404)', async () => {
    server.use(http.get(`${API}/legales/aceptaciones`, () => HttpResponse.json({}, { status: 404 })));
    const { container } = mount();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(container).toBeEmptyDOMElement();
  });
});
