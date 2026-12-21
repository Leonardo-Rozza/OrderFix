/** Screens captured from an invented example shop, in public/landing/. */

export interface Capture {
  name: string;
  kind: 'desktop' | 'mobile';
  alt: string;
}

export const CAPTURES = {
  inicio: {
    name: 'inicio', kind: 'desktop',
    alt: 'Pantalla de Inicio: los equipos del taller cuelgan como etiquetas de colores por etapa, y abajo lo que conviene resolver, la caja y los datos del taller.',
  },
  etapas: {
    name: 'etapas', kind: 'desktop',
    alt: 'Tablero de reparaciones en la etapa En trabajo, con columnas En proceso, Esperando repuesto y No reparable.',
  },
  detalle: {
    name: 'detalle', kind: 'desktop',
    alt: 'Ficha de una reparación: equipo, problema reportado, repuestos con su costo, cliente, precio y ganancia estimada.',
  },
  ganancias: {
    name: 'ganancias', kind: 'desktop',
    alt: 'Ganancias de un mes: total trabajado, costo de repuestos, ganancia y comparación con la inflación.',
  },
  cobros: {
    name: 'cobros', kind: 'desktop',
    alt: 'Cobros del mes separados por método de pago, lista de cobros registrados y datos para cobrar.',
  },
  inventario: {
    name: 'inventario', kind: 'desktop',
    alt: 'Inventario de repuestos con precio, stock y avisos de stock bajo y sin stock.',
  },
  mLista: {
    name: 'm-lista', kind: 'mobile',
    alt: 'Lista de reparaciones en el celular, con equipos recién ingresados y el botón Nueva reparación.',
  },
  mSeguimiento: {
    name: 'm-seguimiento', kind: 'mobile',
    alt: 'Seguimiento en el celular del cliente: estado de la reparación, fechas y botón para escribirle al taller por WhatsApp.',
  },
} satisfies Record<string, Capture>;
