import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

/** Base URL que usa axios en tests (sin VITE_API_*, cae al default + /api). */
export const API = 'http://localhost:8080/api';

/**
 * Servidor MSW para tests. Cada test agrega sus handlers con server.use(...).
 * De base, solo lo que piden formularios que casi ningún test mira: un taller sin categorías.
 */
export const server = setupServer(http.get(`${API}/inventario/categorias`, () => HttpResponse.json([])));
