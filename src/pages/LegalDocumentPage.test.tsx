import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { API, server } from '../test/server';
import { renderWithProviders } from '../test/renderWithProviders';
import { LegalTypePage, LegalVersionPage } from './LegalDocumentPage';

const doc = (over: Record<string, unknown> = {}) => ({
  id: 7, tipo: 'TERMINOS', version: '1.0', titulo: 'Términos y Condiciones', sha256: 'a'.repeat(64),
  publicadoEn: '2026-12-11T12:00:00Z', contenido: '# Términos y Condiciones\n\nUsás OrdenFix **bajo** estas reglas. [Salir](javascript:alert(1))', ...over,
});
const privacy = doc({ id: 8, tipo: 'PRIVACIDAD', titulo: 'Política de Privacidad', contenido: '# Política de Privacidad\n\nTus datos.' });

describe('public legal pages titles', () => {
  it('titles the current terms and privacy pages', async () => {
    server.use(http.get(`${API}/legales/documentos`, () => HttpResponse.json([doc(), privacy])));
    const terms = renderWithProviders(<LegalTypePage tipo="TERMINOS" />);
    await screen.findByRole('heading', { level: 1, name: 'Términos y Condiciones' });
    expect(document.title).toBe('Términos y condiciones · OrdenFix');
    terms.unmount();
    renderWithProviders(<LegalTypePage tipo="PRIVACIDAD" />);
    await screen.findByRole('heading', { level: 1, name: 'Política de Privacidad' });
    expect(document.title).toBe('Política de privacidad · OrdenFix');
  });

  it('titles a specific version with its own document title', async () => {
    server.use(http.get(`${API}/legales/documentos/3`, () => HttpResponse.json(doc({ id: 3, titulo: 'Términos v0.9' }))));
    renderWithProviders(<LegalVersionPage />, { routePath: '/legales/:id', initialEntries: ['/legales/3'] });
    await screen.findByRole('heading', { level: 1 });
    expect(document.title).toBe('Términos v0.9 · OrdenFix');
  });
});

describe('public legal pages', () => {
  it('renders the current document of its type', async () => {
    server.use(http.get(`${API}/legales/documentos`, () => HttpResponse.json([doc(), privacy])));
    const { container } = renderWithProviders(<LegalTypePage tipo="TERMINOS" />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Términos y Condiciones' })).toBeInTheDocument();
    expect(screen.getByText(/Versión 1\.0/)).toBeInTheDocument();
    expect(screen.queryByText('Tus datos.')).not.toBeInTheDocument();
    expect(container.querySelector('a[href^="javascript"]')).toBeNull();
  });

  it('says plainly that the document is not published yet', async () => {
    server.use(http.get(`${API}/legales/documentos`, () => HttpResponse.json([])));
    renderWithProviders(<LegalTypePage tipo="PRIVACIDAD" />);
    expect(await screen.findByText(/todavía no está publicad/i)).toBeInTheDocument();
  });

  it('shows an error with retry and recovers', async () => {
    let calls = 0;
    server.use(http.get(`${API}/legales/documentos`, () => {
      calls += 1;
      return calls === 1 ? new HttpResponse(null, { status: 500 }) : HttpResponse.json([doc()]);
    }));
    renderWithProviders(<LegalTypePage tipo="TERMINOS" />);
    await userEvent.click(await screen.findByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Términos y Condiciones' })).toBeInTheDocument();
  });

  it('reads a specific version by id', async () => {
    server.use(http.get(`${API}/legales/documentos/3`, () => HttpResponse.json(doc({ id: 3, version: '0.9', contenido: '# Versión vieja' }))));
    renderWithProviders(<LegalVersionPage />, { routePath: '/legales/:id', initialEntries: ['/legales/3'] });
    expect(await screen.findByRole('heading', { level: 1, name: 'Versión vieja' })).toBeInTheDocument();
    expect(screen.getByText(/Versión 0\.9/)).toBeInTheDocument();
  });

  it('answers 404 and invalid ids without crashing', async () => {
    server.use(http.get(`${API}/legales/documentos/99`, () => HttpResponse.json({ message: 'no' }, { status: 404 })));
    const first = renderWithProviders(<LegalVersionPage />, { routePath: '/legales/:id', initialEntries: ['/legales/99'] });
    expect(await screen.findByText(/no encontramos esa versión/i)).toBeInTheDocument();
    first.unmount();
    renderWithProviders(<LegalVersionPage />, { routePath: '/legales/:id', initialEntries: ['/legales/abc'] });
    expect(await screen.findByText(/no encontramos esa versión/i)).toBeInTheDocument();
  });
});
