import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Articulo, MetodoPago } from '../types';
import type { Venta } from '../features/ventas/types';
import { MAX_CANTIDAD, MAX_LINEAS } from '../features/ventas/calculos';

export type ArticuloVendible = Pick<Articulo, 'id' | 'nombre' | 'precio' | 'stock'>;

export interface LineaVenta {
  id: string;
  /** null en un artículo suelto. */
  articuloId: number | null;
  nombre: string;
  cantidad: number;
  precio: number | '';
  /** Último stock conocido; null en un artículo suelto. */
  stock: number | null;
  /** Se archivó mientras estaba en la cuenta. */
  archivado?: boolean;
}

interface Cuenta {
  operacionId: string;
  lineas: LineaVenta[];
  metodo: MetodoPago | null;
  referencia: string;
  /** Con cuánto paga el cliente. Es una ayuda para dar el vuelto: no se guarda en la venta. */
  pagaCon: number | '';
}

export interface VentaCobrada {
  venta: Venta;
  vuelto: number;
  cuenta: Pick<Cuenta, 'lineas' | 'metodo' | 'referencia'>;
}

interface CuentaVentaState extends Cuenta {
  /** La última que se cobró, para mostrar el vuelto y poder deshacerla. */
  ultima: VentaCobrada | null;
  /** false si ya no entran más artículos distintos. */
  agregar: (articulo: ArticuloVendible) => boolean;
  agregarSuelto: (nombre: string, precio: number) => boolean;
  cambiarLinea: (id: string, cambio: Partial<Pick<LineaVenta, 'cantidad' | 'precio'>>) => void;
  quitarLinea: (id: string) => void;
  /** Lo que se supo del inventario después de agregarlo. */
  actualizarArticulo: (articuloId: number, dato: { stock?: number; archivado?: boolean }) => void;
  cambiarPago: (cambio: Partial<Pick<Cuenta, 'metodo' | 'referencia' | 'pagaCon'>>) => void;
  vaciar: () => void;
  cobrada: (venta: Venta, vuelto: number) => void;
  /** Vuelve a la cuenta lo que se había cobrado, con otra identidad: es otra venta. */
  recuperar: () => void;
  cerrarUltima: () => void;
}

const cuentaNueva = (): Cuenta => ({
  operacionId: crypto.randomUUID(), lineas: [], metodo: null, referencia: '', pagaCon: '',
});

const acotar = (cantidad: number) => Math.min(MAX_CANTIDAD, Math.max(1, Math.trunc(cantidad) || 1));

/**
 * La cuenta que se está armando en Ventas. Vive en la pestaña (sessionStorage): recargar la página no la pierde
 * ni cambia su identidad, así que reintentar un cobro que quedó en duda no lo registra dos veces.
 */
export const cuentaVentaStore = create<CuentaVentaState>()(persist(
  (set, get) => ({
    ...cuentaNueva(),
    ultima: null,

    agregar: ({ id, nombre, precio, stock }) => {
      const { lineas } = get();
      const actual = lineas.find((linea) => linea.articuloId === id);
      if (!actual && lineas.length >= MAX_LINEAS) return false;
      set({
        ultima: null,
        lineas: actual
          ? lineas.map((linea) => (linea === actual ? { ...linea, stock, archivado: false, cantidad: acotar(linea.cantidad + 1) } : linea))
          : [...lineas, { id: `a${id}`, articuloId: id, nombre, cantidad: 1, precio: precio > 0 ? precio : '', stock }],
      });
      return true;
    },

    agregarSuelto: (nombre, precio) => {
      const { lineas } = get();
      if (lineas.length >= MAX_LINEAS) return false;
      set({ ultima: null, lineas: [...lineas, { id: crypto.randomUUID(), articuloId: null, nombre, cantidad: 1, precio, stock: null }] });
      return true;
    },

    cambiarLinea: (id, cambio) => set(({ lineas }) => ({
      lineas: lineas.map((linea) => (linea.id === id
        ? { ...linea, ...cambio, cantidad: acotar(cambio.cantidad ?? linea.cantidad) }
        : linea)),
    })),

    quitarLinea: (id) => set(({ lineas }) => ({ lineas: lineas.filter((linea) => linea.id !== id) })),

    actualizarArticulo: (articuloId, dato) => set(({ lineas }) => ({
      lineas: lineas.map((linea) => (linea.articuloId === articuloId ? { ...linea, ...dato } : linea)),
    })),

    cambiarPago: (cambio) => set(cambio),
    vaciar: () => set(cuentaNueva()),

    cobrada: (venta, vuelto) => set(({ lineas, metodo, referencia }) => ({
      ...cuentaNueva(), ultima: { venta, vuelto, cuenta: { lineas, metodo, referencia } },
    })),

    recuperar: () => set(({ ultima, lineas }) => (ultima
      // Si ya se empezó otra cuenta no se pisa.
      ? { ...(lineas.length ? {} : { ...cuentaNueva(), ...ultima.cuenta }), ultima: null }
      : {})),

    cerrarUltima: () => set({ ultima: null }),
  }),
  {
    name: 'ordenfix-cuenta-venta',
    storage: createJSONStorage(() => sessionStorage),
    partialize: ({ operacionId, lineas, metodo, referencia, pagaCon }) => ({ operacionId, lineas, metodo, referencia, pagaCon }),
  },
));

/** Al cerrar sesión o entrar con otra cuenta no queda nada de la anterior. */
export const olvidarCuentaVenta = () => {
  cuentaVentaStore.setState({ ...cuentaNueva(), ultima: null });
};
