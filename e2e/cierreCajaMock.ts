import type { Page } from '@playwright/test';
import { mockSalidas } from './salidasMock';

type Fila = Record<string, unknown> & { id: number; hasta: string; dejado: number; estado: string; diferencia: number | null };

const COBROS = 45000.5;
const SALIDAS = 5000;

/** Caja con memoria: empieza sin nada, cada conteo cuenta desde el último activo y anular lo vuelve atrás. */
export const mockCierreCaja = async (page: Page) => {
  // La pantalla se abre desde Salidas.
  await mockSalidas(page);
  const arqueos: Fila[] = [];
  const ultimo = () => arqueos.find(({ estado }) => estado === 'ACTIVO');
  // Los movimientos entran en el primer período; los siguientes empiezan sin nada nuevo.
  const importes = () => {
    const anterior = ultimo()!;
    const primero = anterior.tipo === 'INICIO';
    const [cobros, salidas] = primero ? [COBROS, SALIDAS] : [0, 0];
    return { inicial: anterior.dejado, cobros, salidas, anulaciones: 0, esperado: anterior.dejado + cobros - salidas };
  };
  const acumulada = () => arqueos.filter(({ estado }) => estado === 'ACTIVO').reduce((suma, { diferencia }) => suma + (diferencia ?? 0), 0);
  const conPermiso = (fila: Fila) => ({ ...fila, puedeAnular: fila === ultimo() });
  // Con el final del segmento: Vite también sirve `features/arqueos/api/arqueos.queries.ts`.
  await page.route(/\/api\/arqueos(?:[/?]|$)/, async (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    if (request.method() === 'GET' && pathname.endsWith('/actual')) {
      const anterior = ultimo();
      return route.fulfill({ json: anterior
        ? { iniciado: true, desde: anterior.hasta, contadoPor: 'Administrador OrdenFix', ...importes(), salidasAnteriores: 0, diferenciaAcumulada: acumulada() }
        : { iniciado: false, desde: null, contadoPor: null, inicial: null, cobros: null, salidas: null, anulaciones: null, esperado: null, salidasAnteriores: null, diferenciaAcumulada: null } });
    }
    if (request.method() === 'GET') {
      return route.fulfill({ json: { content: arqueos.map(conPermiso), page: { size: 20, number: 0, totalElements: arqueos.length, totalPages: arqueos.length ? 1 : 0 } } });
    }
    const cuerpo = request.postDataJSON();
    if (pathname.endsWith('/anulacion')) {
      const fila = arqueos.find(({ id }) => id === Number(pathname.split('/').at(-2)))!;
      Object.assign(fila, { estado: 'ANULADO', anuladoAt: '2026-12-24T21:00:00', anuladoPor: 'Administrador OrdenFix', motivoAnulacion: cuerpo.motivo });
      return route.fulfill({ json: conPermiso(fila) });
    }
    const esInicio = pathname.endsWith('/inicio');
    const cuenta = esInicio ? { inicial: null, cobros: null, salidas: null, anulaciones: null, esperado: null } : importes();
    const fila: Fila = {
      id: arqueos.length + 1, tipo: esInicio ? 'INICIO' : 'CIERRE', desde: esInicio ? null : ultimo()!.hasta,
      hasta: `2026-12-24T2${arqueos.length}:00:00`, ...cuenta, contado: cuerpo.contado,
      diferencia: cuenta.esperado === null ? null : Math.round((cuerpo.contado - cuenta.esperado) * 100) / 100,
      dejado: cuerpo.dejado ?? cuerpo.contado, nota: cuerpo.nota ?? null, registradoPor: 'Administrador OrdenFix', estado: 'ACTIVO',
      anuladoAt: null, anuladoPor: null, motivoAnulacion: null,
    };
    arqueos.unshift(fila);
    return route.fulfill({ status: 201, json: conPermiso(fila) });
  });
};
