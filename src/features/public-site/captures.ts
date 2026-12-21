/** Screens captured from an invented example shop, in public/landing/. */

export interface Capture {
  name: string;
  kind: 'desktop' | 'mobile';
  alt: string;
  /** Phone screenshot shown instead of a desktop one under 640px. */
  phone?: string;
}

const shop = (stage: string, alt: string): Capture => ({ name: `taller-${stage}`, kind: 'desktop', alt });
const client = (stage: string, alt: string): Capture => ({ name: `cliente-${stage}`, kind: 'mobile', alt });

export const CAPTURES = {
  inicio: {
    name: 'inicio', kind: 'desktop', phone: 'm-inicio',
    alt: 'Pantalla de Inicio: los equipos del taller cuelgan como etiquetas de colores por etapa, y abajo lo que conviene resolver, la caja y los datos del taller.',
  },
  etapas: {
    name: 'etapas', kind: 'desktop', phone: 'm-etapas',
    alt: 'Tablero de reparaciones en la etapa En trabajo, con columnas En proceso, Esperando repuesto y No reparable.',
  },
  detalle: {
    name: 'detalle', kind: 'desktop',
    alt: 'Ficha de una reparación: equipo, problema reportado, repuestos con su costo, cliente, precio y ganancia estimada.',
  },
  ganancias: {
    name: 'ganancias', kind: 'desktop', phone: 'm-ganancias',
    alt: 'Ganancias de un mes: total trabajado, costo de repuestos, ganancia y comparación con la inflación.',
  },
  cobros: {
    name: 'cobros', kind: 'desktop', phone: 'm-cobros',
    alt: 'Cobros del mes separados por método de pago, lista de cobros registrados y datos para cobrar.',
  },
  inventario: {
    name: 'inventario', kind: 'desktop', phone: 'm-inventario',
    alt: 'Inventario de repuestos con precio, stock y avisos de stock bajo y sin stock.',
  },
  mSeguimiento: {
    name: 'm-seguimiento', kind: 'mobile',
    alt: 'Seguimiento en el celular del cliente: estado de la reparación, fechas y botón para escribirle al taller por WhatsApp.',
  },
  // One repair (a Samsung Galaxy A54) through the five stages, as the shop and as the customer see it.
  tallerIngreso: shop('ingreso', 'Ficha del Samsung Galaxy A54 recién ingresado, con el problema reportado, las condiciones de ingreso y los datos del cliente.'),
  tallerDiagnostico: shop('diagnostico', 'La misma ficha en estado En diagnóstico, con el botón para pasar a Presupuestado.'),
  tallerAprobacion: shop('aprobacion', 'La ficha en estado Presupuestado, a la espera de la respuesta del cliente.'),
  tallerTrabajo: shop('trabajo', 'La ficha En proceso, con el repuesto del inventario, su costo y la ganancia estimada.'),
  tallerListo: shop('listo', 'La ficha Completada, con el cobro pendiente y el botón Entregar equipo.'),
  clienteIngreso: client('ingreso', 'Seguimiento en el celular del cliente: el equipo figura como Ingresado.'),
  clienteDiagnostico: client('diagnostico', 'Seguimiento en el celular del cliente: el taller está revisando el equipo.'),
  clienteAprobacion: client('aprobacion', 'Presupuesto en el celular del cliente, con los botones Aprobar presupuesto y Rechazar.'),
  clienteTrabajo: client('trabajo', 'Seguimiento en el celular del cliente: la reparación está en curso.'),
  clienteListo: client('listo', 'Seguimiento en el celular del cliente: el equipo está reparado y listo para retirar.'),
} satisfies Record<string, Capture>;
