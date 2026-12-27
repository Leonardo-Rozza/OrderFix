import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { authStore } from '../store/auth.store';
import { API, server } from '../test/server';
import { acceptLegalDocuments, getAcceptances, getLegalDocument, getPendingDocuments, getPublishedDocuments } from './legal';

const doc = (over: Record<string, unknown> = {}) => ({
  id: 7, tipo: 'TERMINOS', version: '1.0', titulo: 'Términos y Condiciones', sha256: 'a'.repeat(64),
  publicadoEn: '2026-12-11T12:00:00Z', contenido: '# Términos', ...over,
});
const acceptance = (over: Record<string, unknown> = {}) => ({
  id: 1, documentoId: 7, tipo: 'TERMINOS', version: '1.0', titulo: 'Términos', sha256: 'a'.repeat(64),
  contexto: 'REGISTRO', aceptadoEn: '2026-12-11T12:30:00Z', ...over,
});

describe('legal api', () => {
  it('lists published documents and treats [] as nothing published', async () => {
    server.use(http.get(`${API}/legales/documentos`, () => HttpResponse.json([doc()])));
    expect(await getPublishedDocuments()).toEqual([doc()]);
    server.use(http.get(`${API}/legales/documentos`, () => HttpResponse.json([])));
    expect(await getPublishedDocuments()).toEqual([]);
  });

  it('puts the terms before the privacy policy, whatever the order of the answer', async () => {
    const privacy = doc({ id: 6, tipo: 'PRIVACIDAD', titulo: 'Política de Privacidad' });
    server.use(
      http.get(`${API}/legales/documentos`, () => HttpResponse.json([privacy, doc()])),
      http.get(`${API}/legales/pendientes`, () => HttpResponse.json([privacy, doc()])),
    );
    expect((await getPublishedDocuments()).map(({ tipo }) => tipo)).toEqual(['TERMINOS', 'PRIVACIDAD']);
    expect((await getPendingDocuments()).map(({ tipo }) => tipo)).toEqual(['TERMINOS', 'PRIVACIDAD']);
  });

  it('rejects documents outside the contract', async () => {
    server.use(http.get(`${API}/legales/documentos`, () => HttpResponse.json([doc({ tipo: 'OTRO' })])));
    await expect(getPublishedDocuments()).rejects.toThrow();
  });

  it('reads one version by id', async () => {
    server.use(http.get(`${API}/legales/documentos/7`, () => HttpResponse.json(doc())));
    expect((await getLegalDocument(7)).contenido).toBe('# Términos');
  });

  it('sends the session token to the authenticated endpoints only', async () => {
    authStore.setState({ token: 'tok', isAuthenticated: true });
    const seen: Record<string, string | null> = {};
    server.use(
      http.get(`${API}/legales/documentos`, ({ request }) => { seen.public = request.headers.get('Authorization'); return HttpResponse.json([]); }),
      http.get(`${API}/legales/pendientes`, ({ request }) => { seen.pending = request.headers.get('Authorization'); return HttpResponse.json([doc()]); }),
      http.get(`${API}/legales/aceptaciones`, () => HttpResponse.json([acceptance()])),
    );
    await getPublishedDocuments();
    expect(await getPendingDocuments()).toHaveLength(1);
    expect(await getAcceptances()).toEqual([acceptance()]);
    expect(seen).toEqual({ public: null, pending: 'Bearer tok' });
  });

  it('posts the ids to accept', async () => {
    authStore.setState({ token: 'tok', isAuthenticated: true });
    let body: unknown;
    server.use(http.post(`${API}/legales/aceptaciones`, async ({ request }) => {
      body = await request.json();
      return HttpResponse.json([acceptance(), acceptance({ id: 2, documentoId: 8, tipo: 'PRIVACIDAD' })]);
    }));
    expect(await acceptLegalDocuments([7, 8])).toHaveLength(2);
    expect(body).toEqual({ documentos: [7, 8] });
  });
});
