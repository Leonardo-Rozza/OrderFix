import { http, HttpResponse } from 'msw';
import { API, server } from './server';
import type { PreciosConfig } from '../types';

export const CONFIG_OFICIAL: PreciosConfig = {
  dolar: { valor: 1649.18, origen: 'OFICIAL', fecha: '2026-12-18', desactualizado: false },
  dolarOficial: { valor: 1649.18, fecha: '2026-12-18' },
  dolarPropio: null,
  recargo: 40,
};

export const SIN_RECARGO: PreciosConfig = { ...CONFIG_OFICIAL, recargo: null };

export const SIN_DOLAR: PreciosConfig = { dolar: null, dolarOficial: null, dolarPropio: null, recargo: 40 };

/** Responde GET /precios/config y cuenta los pedidos. */
export const mockPreciosConfig = (config: PreciosConfig = CONFIG_OFICIAL) => {
  const pedidos = { count: 0 };
  server.use(http.get(`${API}/precios/config`, () => {
    pedidos.count += 1;
    return HttpResponse.json(config);
  }));
  return pedidos;
};
