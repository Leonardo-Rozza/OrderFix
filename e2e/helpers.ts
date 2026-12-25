import { expect, type BrowserContext, type Page } from '@playwright/test';

// --- JWT de mentira con exp futura (para pasar el guard de sesión) ---
const b64url = (o: object) =>
  Buffer.from(JSON.stringify(o)).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');

export interface TokenOptions {
  /** Seconds the token stays valid after `iat` (default 1 h). */
  lifetimeSec?: number;
  /** Issue instant in epoch seconds (default: now). */
  iat?: number;
  sid?: string;
  /** Login instant in epoch seconds (default: `iat`). */
  authTime?: number;
}

/** Access token shaped like the real ones: session id, login instant, iat and exp. */
export const futureToken = (role = 'ROLE_ADMIN', options: TokenOptions = {}) => {
  const iat = options.iat ?? Math.floor(Date.now() / 1000);
  return `${b64url({ alg: 'HS256' })}.${b64url({
    sub: 'admin@mvgr.com', role, tallerId: 1,
    sid: options.sid ?? 'e2e-session', auth_time: options.authTime ?? iat,
    iat, exp: iat + (options.lifetimeSec ?? 3600),
  })}.firma`;
};

/** Inyecta sesión en localStorage (formato de zustand persist) antes de cargar la app. */
export const seedAuth = async (
  context: BrowserContext,
  token = futureToken(),
  email = 'admin@mvgr.com',
) => {
  const value = JSON.stringify({
    state: { token, email, isAuthenticated: true },
    version: 0,
  });
  await context.addInitScript((v) => {
    window.localStorage.setItem('ordenfix-auth', v as string);
  }, value);
};

const normalizeSearch = (value: string) => value
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase();

/** Emula el contrato real de búsqueda/paginación para que E2E no oculte truncamientos. */
const pageOf = <T>(items: T[], url?: URL) => {
  const q = normalizeSearch(url?.searchParams.get('q')?.trim() ?? '');
  const filtered = q
    ? items.filter((item) => normalizeSearch(JSON.stringify(item)).includes(q))
    : items;
  const [sortField, sortDirection] = (url?.searchParams.get('sort') ?? '').split(',');
  const ordered = sortField
    ? [...filtered].sort((left, right) => {
        const leftValue = typeof left === 'object' && left !== null
          ? (left as Record<string, unknown>)[sortField]
          : left;
        const rightValue = typeof right === 'object' && right !== null
          ? (right as Record<string, unknown>)[sortField]
          : right;
        const comparison = typeof leftValue === 'number' && typeof rightValue === 'number'
          ? leftValue - rightValue
          : String(leftValue ?? '').localeCompare(String(rightValue ?? ''), 'es', {
              numeric: true,
              sensitivity: 'base',
            });
        return sortDirection?.toLowerCase() === 'desc' ? -comparison : comparison;
      })
    : filtered;
  const requestedPage = Math.max(0, Number(url?.searchParams.get('page') ?? 0) || 0);
  const size = Math.max(1, Number(url?.searchParams.get('size') ?? 20) || 20);
  const totalPages = ordered.length === 0 ? 0 : Math.ceil(ordered.length / size);
  const start = requestedPage * size;

  return {
    content: ordered.slice(start, start + size),
    page: { size, number: requestedPage, totalElements: ordered.length, totalPages },
  };
};

const defaultSuscripcion = {
  plan: 'FREE',
  estado: 'TRIAL',
  fechaInicio: null,
  fechaFinTrial: null,
  proximoCobro: null,
  reparacionesEsteMes: 0,
  limiteReparacionesMes: null,
  funciones: { inventario: true, cobros: true, empleadosMultiples: true, ventas: true, salidas: true, arqueos: true },
};

export const defaultPerfil = {
  usuario: {
    id: 1,
    username: 'Administrador OrdenFix',
    email: 'admin@mvgr.com',
    role: 'ADMIN',
    emailVerificado: true,
  },
  taller: {
    id: 1,
    nombre: 'MVGR Reparaciones',
    telefono: '1155550000',
  },
};

const defaultSeguimiento = {
  codigo: 'ABC123',
  finalizada: false,
  estado: 'EN_PROCESO',
  marca: 'Apple',
  modelo: 'iPhone 13',
  taller: 'MVGR Reparaciones',
  tallerTelefono: '+54 9 11 4567-8900',
  fechaIngreso: '2026-06-10',
  fechaEstimadaEntrega: '2026-06-20',
  presupuesto: {
    id: 1,
    estado: 'PENDIENTE',
    items: [{ descripcion: 'Pantalla', cantidad: 1, precioUnitario: 50000 }],
    total: 50000,
    observaciones: null,
    fechaRespuesta: null,
  },
};

/** Transiciones del backend (TransicionesEstado): los fixtures traen las reglas que calcula el servidor. */
const TRANSICIONES: Record<string, string[]> = {
  INGRESADO: ['EN_DIAGNOSTICO', 'PRESUPUESTADO', 'EN_PROCESO', 'CANCELADO'],
  EN_DIAGNOSTICO: ['PRESUPUESTADO', 'NO_REPARABLE', 'CANCELADO'],
  PRESUPUESTADO: ['EN_PROCESO', 'LISTO_SIN_REPARAR', 'CANCELADO'],
  EN_PROCESO: ['ESPERANDO_REPUESTO', 'ESPERANDO_ADICIONAL', 'COMPLETADO', 'NO_REPARABLE', 'LISTO_SIN_REPARAR'],
  ESPERANDO_REPUESTO: ['EN_PROCESO', 'NO_REPARABLE', 'CANCELADO'],
  ESPERANDO_ADICIONAL: ['EN_PROCESO', 'COMPLETADO', 'LISTO_SIN_REPARAR'],
  NO_REPARABLE: ['LISTO_SIN_REPARAR'],
  COMPLETADO: ['EN_PROCESO', 'ENTREGADO', 'ABANDONADO'],
  LISTO_SIN_REPARAR: ['ENTREGADO', 'ABANDONADO'],
  ENTREGADO: [],
  ABANDONADO: [],
  CANCELADO: [],
};

/** `editable`, `eliminable` y `transicionesPermitidas` según el estado; lo explícito en el fixture manda. */
const reglasDe = (estado: unknown) => ({
  editable: (TRANSICIONES[String(estado)] ?? []).length > 0,
  eliminable: false,
  transicionesPermitidas: TRANSICIONES[String(estado)] ?? [],
});
const conReglas = <T extends { estado?: unknown }>(reparacion: T) => ({ ...reglasDe(reparacion.estado), ...reparacion });

const defaultReparacionDetalle = {
  id: 1,
  equipoId: 1,
  descripcionProblema: 'Pantalla rota',
  estado: 'ENTREGADO',
  precioEstimado: 50_000,
  precioFinal: 50_000,
  fechaIngreso: '2026-08-01',
  fechaEstimadaEntrega: '2026-08-05',
  fechaEntrega: '2026-08-05',
  codigoSeguimiento: 'ABC123',
  numeroOrden: 'ORD-2026-0001',
  total: 50_000,
  totalRepuestos: 0,
  cobrado: 10_000,
  saldo: 40_000,
  excedente: 0,
  requiereRevision: false,
  estadoPago: 'PARCIAL',
  patronDesbloqueo: null,
  pinDesbloqueo: null,
  accesorios: null,
  condicionesIngreso: null,
  observaciones: null,
  tecnicoId: null,
  tecnicoNombre: null,
  fotos: [],
  mojado: false,
  trabajoEnPlaca: false,
  noTesteableAlIngreso: false,
  tieneBloqueoPantalla: false,
  tieneCuentaVinculada: 'NINGUNA',
  clienteConoceCredenciales: false,
  riesgoCuentaSinCredenciales: false,
  fechaConformidadEntrega: '2026-08-05',
  garantiaDias: 90,
  garantiaInicio: '2026-08-05',
  garantiaFin: '2042-12-31',
  garantiaCondiciones: 'Cubre el trabajo realizado',
  garantiaVigente: true,
  esGarantia: false,
  reparacionOrigenId: null,
  equipoMarca: 'Apple',
  equipoModelo: 'iPhone 13',
  clienteId: 1,
  clienteNombre: 'Ana',
  clienteApellido: 'Gómez',
  clienteTelefono: '1155550000',
};

const defaultResumenDigital = {
  reparacionId: 1,
  numeroOrden: 'ORD-2026-0001',
  codigoSeguimiento: 'ABC123',
  fecha: '2026-08-05T12:00:00',
  estado: 'ENTREGADO',
  taller: {
    nombre: 'MVGR Reparaciones',
    telefono: '1155550000',
  },
  cliente: {
    nombre: 'Ana',
    apellido: 'Gómez',
    telefono: '1155550000',
  },
  equipo: {
    marca: 'Apple',
    modelo: 'iPhone 13',
    descripcionProblema: 'Pantalla rota',
  },
  detalle: {
    repuestos: [],
    manoDeObra: 50_000,
    totalRepuestos: 0,
  },
  importes: {
    total: 50_000,
    cobrado: 10_000,
    saldo: 40_000,
    excedente: 0,
    requiereRevision: false,
    pagado: false,
  },
  pagos: [],
  datosCobro: null,
  documentoFiscal: false,
  leyenda: 'Documento informativo. No es factura ni comprobante fiscal y no reemplaza los emitidos por ARCA.',
  // Compatibilidad del backend: los campos planos siguen presentes durante la transición.
  tallerNombre: 'MVGR Reparaciones',
  tallerTelefono: '1155550000',
  clienteNombre: 'Ana',
  clienteApellido: 'Gómez',
  clienteTelefono: '1155550000',
  equipoMarca: 'Apple',
  equipoModelo: 'iPhone 13',
  descripcionProblema: 'Pantalla rota',
  repuestos: [],
  manoDeObra: 50_000,
  totalRepuestos: 0,
  total: 50_000,
  cobrado: 10_000,
  saldo: 40_000,
  excedente: 0,
  requiereRevision: false,
  pagado: false,
};

export interface MockData {
  /** Identidad visible del usuario y taller autenticados. */
  perfil?: Record<string, unknown>;
  reparaciones?: unknown[];
  /** Reparación denormalizada de GET /reparaciones/:id. */
  reparacionDetalle?: Record<string, unknown>;
  /** Sub-listado simple de GET /reparaciones/equipo/:id. */
  reparacionesEquipo?: unknown[];
  equipos?: unknown[];
  clientes?: unknown[];
  repuestos?: unknown[];
  /** Sub-listado de repuestos asociados a una reparación. */
  repuestosReparacion?: unknown[];
  /** Sub-listado simple de presupuestos de una reparación. */
  presupuestos?: unknown[];
  articulos?: unknown[];
  usuarios?: unknown[];
  /** Sobrescribe la respuesta de /suscripcion (p. ej. para gating PRO). */
  suscripcion?: Record<string, unknown>;
  /** Estado inicial del seguimiento público; el approve/reject lo muta. */
  seguimiento?: Record<string, unknown>;
  /** Respuesta de /reparaciones/:id/cobros. */
  cobros?: Record<string, unknown>;
  /** Respuesta canónica de /reparaciones/:id/resumen-digital. */
  resumenDigital?: Record<string, unknown>;
  /** @deprecated Compatibilidad de fixtures de /reparaciones/:id/recibo. */
  recibo?: Record<string, unknown>;
  /** Respuesta de /caja para pruebas de filtros y responsive. */
  caja?: Record<string, unknown>;
  /** Configuración mutable de referencias públicas del taller. */
  datosCobro?: Record<string, unknown>;
  /** Respuesta de /ganancias según el mes pedido (YYYY-MM) o, si se pidió un rango de días, ese rango. */
  ganancias?: (mes: string, rango?: { desde: string; hasta: string }, inflacionEstimada?: boolean) => Record<string, unknown>;
  /** Configuración de dólar y recargo (GET /precios/config); el PUT la reemplaza. Por defecto: dólar oficial y recargo 40 %. */
  preciosConfig?: Record<string, unknown>;
  /** Respuesta de GET /inventario/precios-atrasados. */
  preciosAtrasados?: unknown[];
  /**
   * Clientes por avisar (GET /reparaciones/avisos-pendientes). Registrar un aviso saca la fila y deshacerlo la devuelve,
   * y el contador de Inicio sigue la lista. Sin esto la lista está vacía y el contador no viaja (backend anterior).
   */
  avisos?: Array<Record<string, unknown>>;
}

/** Mockea toda la API (/api/**) a nivel de red, así los E2E no dependen del backend. */
export const mockApi = async (page: Page, data: MockData = {}) => {
  const { reparaciones = [], equipos = [], clientes = [], repuestos = [], articulos = [] } = data;
  const reparacionDetalle: Record<string, unknown> = conReglas({ ...defaultReparacionDetalle, ...(data.reparacionDetalle ?? {}) });
  const reparacionesEquipo = data.reparacionesEquipo ?? [];
  const repuestosReparacion = data.repuestosReparacion ?? [];
  const presupuestos = data.presupuestos ?? [];
  const usuarios = data.usuarios ?? [];
  const suscripcion = data.suscripcion ?? defaultSuscripcion;
  const perfil = data.perfil ?? defaultPerfil;
  const cobros = data.cobros ?? {
    total: 0,
    cobrado: 0,
    saldo: 0,
    excedente: 0,
    requiereRevision: false,
    pagado: false,
    cobros: [],
  };
  const datosCobro = {
    alias: null,
    titular: null,
    entidad: null,
    mostrarEnResumen: true,
    qrDisponible: false,
    qrVersion: null,
    ...(data.datosCobro ?? {}),
  };
  const qrCobroPng = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    'base64',
  );
  // Dólar oficial del 18/12 y recargo 40 %: el mismo ejemplo del contrato (US$ 20 × $ 1.649,18 = $ 32.983,60).
  const preciosConfig: Record<string, unknown> = {
    dolar: { valor: 1649.18, origen: 'OFICIAL', fecha: '2026-12-18', desactualizado: false },
    dolarOficial: { valor: 1649.18, fecha: '2026-12-18' },
    dolarPropio: null,
    recargo: 40,
    ...(data.preciosConfig ?? {}),
  };
  const preciosAtrasados = data.preciosAtrasados ?? [];
  // Avisos al cliente: estado mutable, como el backend.
  const avisos = data.avisos ? [...data.avisos] : [];
  const avisosQuitados = new Map<number, Record<string, unknown>>();
  let proximoAvisoId = 900;
  // Estado mutable del seguimiento (para que aprobar/rechazar cambie el badge al refetch).
  const seguimiento = JSON.parse(JSON.stringify(data.seguimiento ?? defaultSeguimiento));

  // Google Identity Services nunca sale a la red real en E2E: o lo reemplaza `stubGoogleIdentity`
  // (init script, el script ni se inyecta) o falla rápido y la pantalla explica por qué no hay botón.
  await page.route('https://accounts.google.com/**', (route) => route.abort());

  // Solo interceptamos el backend (localhost:8080), NO los módulos que Vite
  // sirve en dev desde /src/api/... (un glob **/api/** los pisaría).
  await page.route((url) => url.origin === 'http://localhost:8080', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const pathname = url.pathname;
    const method = req.method();

    // Auth
    if (pathname.endsWith('/api/auth/login') && method === 'POST') {
      return route.fulfill({ json: { token: futureToken(), type: 'Bearer', email: 'admin@mvgr.com' } });
    }

    // Renovación de sesión: mismo sid y auth_time, exp corrida hacia adelante.
    if (pathname.endsWith('/api/auth/refresh') && method === 'POST') {
      const current = (req.headers()['authorization'] ?? '').replace('Bearer ', '');
      const claims = JSON.parse(Buffer.from(current.split('.')[1] ?? 'e30', 'base64url').toString()) as { sid?: string; auth_time?: number };
      return route.fulfill({ json: {
        token: futureToken('ROLE_ADMIN', { sid: claims.sid, authTime: claims.auth_time, lifetimeSec: 1800 }),
        type: 'Bearer', email: 'admin@mvgr.com', emailVerificado: true,
      } });
    }

    // Referencias públicas del taller y QR autenticado.
    if (pathname.endsWith('/api/taller/datos-cobro') && method === 'GET') {
      return route.fulfill({ json: datosCobro });
    }
    if (pathname.endsWith('/api/taller/datos-cobro') && method === 'PUT') {
      Object.assign(datosCobro, req.postDataJSON() as Record<string, unknown>);
      return route.fulfill({ json: datosCobro });
    }
    if (pathname.endsWith('/api/taller/datos-cobro/qr') && method === 'GET') {
      if (!datosCobro.qrDisponible) {
        return route.fulfill({
          status: 404,
          json: { status: 404, code: 'QR_COBRO_NO_CONFIGURADO', message: 'QR no configurado' },
        });
      }
      return route.fulfill({
        body: qrCobroPng,
        contentType: 'image/png',
        headers: { 'Cache-Control': 'private, no-store', ETag: String(datosCobro.qrVersion) },
      });
    }
    if (pathname.endsWith('/api/taller/datos-cobro/qr') && method === 'PUT') {
      datosCobro.qrDisponible = true;
      datosCobro.qrVersion = `sha-e2e-${Date.now()}`;
      return route.fulfill({ json: datosCobro });
    }
    if (pathname.endsWith('/api/taller/datos-cobro/qr') && method === 'DELETE') {
      datosCobro.qrDisponible = false;
      datosCobro.qrVersion = null;
      return route.fulfill({ json: datosCobro });
    }

    // Ingreso rápido
    if (pathname.endsWith('/api/reparaciones/ingreso-rapido') && method === 'POST') {
      return route.fulfill({
        status: 201,
        json: { clienteId: 1, equipoId: 1, clienteNuevo: true, reparacion: { id: 999, equipoId: 1 } },
      });
    }

    // Update de reparación (PUT)
    if (/\/api\/reparaciones\/\d+$/.test(pathname) && method === 'PUT') {
      const id = Number(pathname.match(/reparaciones\/(\d+)$/)![1]);
      const body = req.postDataJSON() as { estado?: unknown };
      return route.fulfill({ json: { ...reglasDe(body.estado), id, ...body } });
    }

    // Cambiar estado: el siguiente GET debe reflejar la transición confirmada.
    if (/\/api\/reparaciones\/\d+\/estado$/.test(pathname) && method === 'PATCH') {
      const id = Number(pathname.match(/reparaciones\/(\d+)\/estado/)![1]);
      const estado = (req.postDataJSON() as { estado?: string })?.estado;
      Object.assign(reparacionDetalle, { id, estado, ...reglasDe(estado) });
      return route.fulfill({ json: reparacionDetalle });
    }

    // Alta de reparación contra equipo existente
    if (pathname.endsWith('/api/reparaciones') && method === 'POST') {
      return route.fulfill({ status: 201, json: { id: 1000, ...(req.postDataJSON() as object) } });
    }

    // Resumen digital canónico y alias backend de transición.
    if (/\/api\/reparaciones\/\d+\/(resumen-digital|recibo)$/.test(pathname) && method === 'GET') {
      return route.fulfill({
        json: data.resumenDigital ?? data.recibo ?? defaultResumenDigital,
      });
    }

    // Cobros de una reparación
    if (/\/api\/reparaciones\/\d+\/cobros$/.test(pathname) && method === 'GET') {
      return route.fulfill({ json: cobros });
    }
    if (/\/api\/reparaciones\/\d+\/cobros$/.test(pathname) && method === 'POST') {
      const body = req.postDataJSON() as { monto?: number; metodo?: string; referencia?: string; observaciones?: string };
      const reparacionId = Number(pathname.match(/reparaciones\/(\d+)\/cobros$/)?.[1]);
      return route.fulfill({
        status: 201,
        json: {
          id: 1,
          reparacionId,
          fecha: '2026-06-22T10:00:00',
          referencia: null,
          observaciones: null,
          estado: 'ACTIVO',
          anuladoAt: null,
          anuladoPorNombre: null,
          motivoAnulacion: null,
          ...body,
        },
      });
    }
    const anulacionCobroMatch = pathname.match(/\/api\/reparaciones\/(\d+)\/cobros\/(\d+)\/anulacion$/);
    if (anulacionCobroMatch && method === 'POST') {
      const cobroId = Number(anulacionCobroMatch[2]);
      const body = req.postDataJSON() as { motivo?: string };
      const movimientos = Array.isArray(cobros.cobros)
        ? cobros.cobros as Array<Record<string, unknown>>
        : [];
      const actual = movimientos.find((movimiento) => movimiento.id === cobroId) ?? {
        id: cobroId,
        reparacionId: Number(anulacionCobroMatch[1]),
        monto: 0,
        metodo: 'OTRO',
        referencia: null,
        observaciones: null,
        fecha: '2026-06-22T10:00:00',
      };
      const anulado = {
        ...actual,
        estado: 'ANULADO',
        anuladoAt: '2026-08-23T12:00:00',
        anuladoPorNombre: 'Administrador OrdenFix',
        motivoAnulacion: body.motivo ?? null,
      };
      const historiaActualizada = movimientos.some((movimiento) => movimiento.id === cobroId)
        ? movimientos.map((movimiento) => movimiento.id === cobroId ? anulado : movimiento)
        : [...movimientos, anulado];
      cobros.cobros = historiaActualizada;
      const total = typeof cobros.total === 'number' ? cobros.total : 0;
      const cobradoActivo = historiaActualizada.reduce((sum, movimiento) => (
        movimiento.estado === 'ANULADO'
          ? sum
          : sum + (typeof movimiento.monto === 'number' ? movimiento.monto : 0)
      ), 0);
      cobros.cobrado = cobradoActivo;
      cobros.saldo = Math.max(total - cobradoActivo, 0);
      cobros.excedente = Math.max(cobradoActivo - total, 0);
      cobros.requiereRevision = Number(cobros.excedente) > 0;
      cobros.pagado = total > 0 && cobradoActivo >= total;
      reparacionDetalle.cobrado = cobradoActivo;
      reparacionDetalle.saldo = cobros.saldo;
      reparacionDetalle.excedente = cobros.excedente;
      reparacionDetalle.requiereRevision = cobros.requiereRevision;
      reparacionDetalle.estadoPago = cobros.pagado
        ? 'PAGADO'
        : cobradoActivo > 0
          ? 'PARCIAL'
          : 'SIN_COBRAR';
      return route.fulfill({ json: anulado });
    }

    // Avisos al cliente: lista de pendientes, registrar y deshacer.
    if (pathname.endsWith('/api/reparaciones/avisos-pendientes') && method === 'GET') {
      return route.fulfill({ json: pageOf(avisos, url) });
    }
    const avisoPostMatch = pathname.match(/\/api\/reparaciones\/(\d+)\/avisos$/);
    if (avisoPostMatch && method === 'POST') {
      const reparacionId = Number(avisoPostMatch[1]);
      const { canal } = req.postDataJSON() as { canal: string };
      const indice = avisos.findIndex((fila) => fila.reparacionId === reparacionId);
      const avisoId = proximoAvisoId++;
      if (indice >= 0) avisosQuitados.set(avisoId, avisos.splice(indice, 1)[0]);
      return route.fulfill({
        status: 201,
        json: {
          aviso: { id: avisoId, estado: 'COMPLETADO', canal, fecha: '2026-12-19T14:30:00', usuario: 'Administrador OrdenFix' },
          whatsapp: canal === 'WHATSAPP'
            ? { url: 'https://wa.me/5491155550000?text=Hola', telefono: '5491155550000', mensaje: 'Hola', linkSeguimiento: 'x' }
            : null,
        },
      });
    }
    const avisoDeleteMatch = pathname.match(/\/api\/reparaciones\/(\d+)\/avisos\/(\d+)$/);
    if (avisoDeleteMatch && method === 'DELETE') {
      const vuelve = avisosQuitados.get(Number(avisoDeleteMatch[2]));
      if (vuelve) avisos.unshift(vuelve);
      return route.fulfill({ status: 204, body: '' });
    }

    // Subrecursos de una reparación: el backend responde arrays simples.
    if (/\/api\/reparaciones\/\d+\/presupuestos$/.test(pathname) && method === 'GET') {
      return route.fulfill({ json: presupuestos });
    }
    if (/\/api\/repuestos\/reparacion\/\d+$/.test(pathname) && method === 'GET') {
      return route.fulfill({ json: repuestosReparacion });
    }
    // Costo de un repuesto (solo ADMIN): el detalle recalcula la ganancia como lo hace el backend.
    if (/\/api\/repuestos\/\d+\/costo$/.test(pathname) && method === 'PATCH') {
      const id = Number(pathname.match(/repuestos\/(\d+)\/costo/)![1]);
      const { costo } = req.postDataJSON() as { costo: number };
      const partes = repuestosReparacion as { id: number; costo?: number | null; cantidad?: number }[];
      const repuesto = partes.find((parte) => parte.id === id);
      if (!repuesto) return route.fulfill({ status: 404, json: { code: 'RECURSO_NO_ENCONTRADO' } });
      repuesto.costo = costo;
      const previa = reparacionDetalle.ganancia as
        | { total: number; repuestosSinCosto: { id: number }[] }
        | null
        | undefined;
      if (previa) {
        const restantes = previa.repuestosSinCosto.filter((sinCosto) => sinCosto.id !== id);
        const costoRepuestos = partes.reduce((suma, parte) => suma + (parte.costo ?? 0) * (parte.cantidad ?? 1), 0);
        reparacionDetalle.ganancia = {
          ...previa,
          costoRepuestos,
          repuestosSinCosto: restantes,
          ganancia: restantes.length > 0 ? null : previa.total - costoRepuestos,
        };
      }
      return route.fulfill({ json: repuesto });
    }
    if (/\/api\/reparaciones\/equipo\/\d+$/.test(pathname) && method === 'GET') {
      return route.fulfill({ json: (reparacionesEquipo as { estado?: unknown }[]).map(conReglas) });
    }

    // Detalle denormalizado (equipo + cliente), después de sus subrecursos.
    if (/\/api\/reparaciones\/\d+$/.test(pathname) && method === 'GET') {
      return route.fulfill({ json: reparacionDetalle });
    }

    // Ganancias del mes (solo administradores)
    if (pathname.endsWith('/api/ganancias') && method === 'GET') {
      const mes = url.searchParams.get('mes') ?? '2026-12';
      const desde = url.searchParams.get('desde');
      const hasta = url.searchParams.get('hasta');
      const rango = desde && hasta ? { desde, hasta } : undefined;
      return route.fulfill({ json: data.ganancias ? data.ganancias(mes, rango, url.searchParams.get('inflacionEstimada') === 'true') : { mes: rango ? null : mes, desde: rango?.desde ?? `${mes}-01`, hasta: rango?.hasta ?? `${mes}-28`, enCurso: false, reparaciones: 0, total: 0, costoRepuestos: 0, ganancia: null, sinCosto: [], anterior: null, comparacion: null, sinComparacion: rango ? 'RANGO' : 'SIN_MES_ANTERIOR' } });
    }

    // Caja por período
    if (pathname.endsWith('/api/caja') && method === 'GET') {
      return route.fulfill({
        json:
          data.caja ??
          {
            desde: '2026-08-13',
            hasta: '2026-08-13',
            totalCobrado: 0,
            cantidad: 0,
            porMetodo: {},
            cobros: [],
          },
      });
    }

    // Listados (GET)
    if (pathname.endsWith('/api/reparaciones') && method === 'GET') {
      const estado = url.searchParams.get('estado');
      const items = estado
        ? (reparaciones as { estado?: string }[]).filter((r) => r.estado === estado)
        : reparaciones;
      return route.fulfill({ json: pageOf((items as { estado?: unknown }[]).map(conReglas), url) });
    }
    if (pathname.endsWith('/api/equipos') && method === 'GET') return route.fulfill({ json: pageOf(equipos, url) });
    const equiposClienteMatch = pathname.match(/\/api\/equipos\/cliente\/(\d+)$/);
    if (equiposClienteMatch && method === 'GET') {
      const clienteId = Number(equiposClienteMatch[1]);
      const items = (equipos as { clienteId?: number }[]).filter((equipo) => equipo.clienteId === clienteId);
      return route.fulfill({ json: items });
    }
    if (pathname.endsWith('/api/clientes') && method === 'GET') return route.fulfill({ json: pageOf(clientes, url) });
    if (pathname.endsWith('/api/repuestos') && method === 'GET') return route.fulfill({ json: pageOf(repuestos, url) });
    if (pathname.endsWith('/api/usuarios') && method === 'GET') return route.fulfill({ json: usuarios });

    // Dólar y recargo del taller (solo ADMIN). El PUT reemplaza ambos y devuelve la misma forma.
    if (pathname.endsWith('/api/precios/config') && method === 'GET') return route.fulfill({ json: preciosConfig });
    if (pathname.endsWith('/api/precios/config') && method === 'PUT') {
      const { dolarPropio, recargo } = req.postDataJSON() as { dolarPropio: number | null; recargo: number | null };
      const oficial = preciosConfig.dolarOficial as { valor: number; fecha: string } | null;
      Object.assign(preciosConfig, {
        dolarPropio,
        recargo,
        dolar: dolarPropio != null
          ? { valor: dolarPropio, origen: 'PROPIO', fecha: '2026-12-19', desactualizado: false }
          : oficial ? { ...oficial, origen: 'OFICIAL', desactualizado: false } : null,
      });
      return route.fulfill({ json: preciosConfig });
    }

    // Inventario
    if (pathname.endsWith('/api/inventario/precios-atrasados') && method === 'GET') return route.fulfill({ json: preciosAtrasados });
    if (pathname.endsWith('/api/inventario/categorias') && method === 'GET') return route.fulfill({ json: [] });
    if (pathname.endsWith('/api/inventario') && method === 'GET') return route.fulfill({ json: pageOf(articulos, url) });
    if (pathname.endsWith('/api/inventario') && method === 'POST') {
      return route.fulfill({ status: 201, json: { id: 1, stock: 0, ...(req.postDataJSON() as object) } });
    }

    // Seguimiento público: aprobar / rechazar presupuesto (muta el estado)
    const accionMatch = pathname.match(/\/api\/seguimiento\/[^/]+\/presupuesto\/(aprobar|rechazar)$/);
    if (accionMatch && method === 'POST') {
      if (seguimiento.presupuesto) {
        seguimiento.presupuesto.estado = accionMatch[1] === 'aprobar' ? 'APROBADO' : 'RECHAZADO';
      }
      return route.fulfill({ json: {} });
    }

    // Seguimiento público (GET)
    if (pathname.includes('/api/seguimiento/') && method === 'GET') {
      return route.fulfill({ json: seguimiento });
    }

    // Dashboard
    if (pathname.endsWith('/api/dashboard')) {
      return route.fulfill({
        json: {
          reparacionesPorEstado: { INGRESADO: 0, EN_PROCESO: 0, ESPERANDO_REPUESTO: 0, COMPLETADO: 0, ENTREGADO: 0 },
          totalReparaciones: 0,
          reparacionesEsteMes: 0,
          equiposListos: 0,
          plan: 'FREE',
          estadoSuscripcion: 'TRIAL',
          limiteReparacionesMes: null,
          cupoUsadoMes: 0,
          dinero: {
            cobradoHoy: 0, cobradoMes: 0, pendienteDeCobro: 0, ordenesConSaldo: 0,
            ticketPromedioMes: null, entregadasMes: 0,
          },
          taller: {
            activas: 0, atrasadas: 0, listosParaRetirar: 0, listosDemorados: 0, diasDemora: 7,
            presupuestosEsperando: 0, tiempoPromedioDias: null,
            ...(data.avisos ? { avisosPendientes: avisos.length } : {}),
          },
          tecnicos: [],
        },
      });
    }

    // Suscripción
    if (pathname.endsWith('/api/suscripcion')) {
      return route.fulfill({ json: suscripcion });
    }

    // Perfil autenticado. Es explícito para detectar cambios de contrato en E2E.
    if (pathname.endsWith('/api/perfil') && method === 'GET') {
      return route.fulfill({ json: perfil });
    }

    // Default: lista vacía / OK
    return route.fulfill({ json: pageOf([]) });
  });
};

/**
 * Desktop (>= 1024 px) keeps identity, plan usage and "Cerrar sesión" inside the account menu of
 * the top bar: clicks the trigger (auto-waiting) and waits for the menu. No-op on mobile, where
 * those controls are always on screen. Idempotent.
 */
export const openAccountMenu = async (page: Page) => {
  // Decide by viewport, not by a non-waiting visibility check that can race the profile load.
  if ((page.viewportSize()?.width ?? 0) < 1024) return;
  const trigger = page.getByRole('button', { name: /^Cuenta( de .+)?: perfil, plan y cerrar sesión$/ });
  const menu = page.getByRole('group', { name: 'Cuenta', exact: true });
  if (!(await menu.isVisible())) await trigger.click();
  await menu.waitFor({ state: 'visible' });
};

/** The headline of Inicio says how the workshop is; the numbers change with each scenario. */
export const inicioHeading = /equipos? en el taller|Todavía no entró ningún equipo/;

const THEME_TITLES = { light: 'Tema: Claro', dark: 'Tema: Oscuro' } as const;

/** Visible theme toggle. Its accessible name always starts with the current mode ("Tema: …"). */
export const themeToggle = (page: Page) => page.locator('button[title^="Tema:"]:visible').first();

/**
 * Cycles the theme toggle (Claro → Oscuro → Sistema) until the explicit preference is reached,
 * then waits for the document to apply it. Idempotent.
 */
export const setThemePreference = async (page: Page, theme: keyof typeof THEME_TITLES) => {
  const toggle = themeToggle(page);
  for (let clicks = 0; clicks < 3; clicks += 1) {
    if ((await toggle.getAttribute('title')) === THEME_TITLES[theme]) break;
    await toggle.click();
  }
  await expect(toggle).toHaveAttribute('title', THEME_TITLES[theme]);
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
};
