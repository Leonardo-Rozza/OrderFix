import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { API, server } from '../../test/server';
import { fetchPerfil } from './perfil.queries';

const perfil = {
  usuario: { id: 1, username: 'a', email: 'a@b.test', role: 'ADMIN', emailVerificado: true },
  taller: { id: 1, nombre: 'Taller', telefono: null },
};

describe('perfil — fotosHabilitadas', () => {
  it('conserva el indicador y tolera un backend que no lo manda', async () => {
    server.use(http.get(`${API}/perfil`, () => HttpResponse.json({ ...perfil, fotosHabilitadas: true }), { once: true }));
    await expect(fetchPerfil()).resolves.toHaveProperty('fotosHabilitadas', true);
    server.use(http.get(`${API}/perfil`, () => HttpResponse.json(perfil)));
    expect((await fetchPerfil()).fotosHabilitadas).toBeUndefined();
  });
});
