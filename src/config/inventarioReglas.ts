import type { TipoMovimientoStock } from '../types';

/** Textos de las reglas del inventario. Los usa la pantalla (antes de actuar) y los mensajes de error (después). */

export const MOTIVO_ELIMINAR_SOLO_ADMIN = 'Solo un administrador puede eliminar artículos.';

export const MOTIVO_ARCHIVAR_SOLO_ADMIN = 'Solo un administrador puede archivar artículos.';

export const MOTIVO_REACTIVAR_SOLO_ADMIN = 'Solo un administrador puede reactivar artículos.';

export const MOTIVO_ARTICULO_EN_USO = 'Está usado en reparaciones o ventas. Archivalo para sacarlo de la lista.';

/** Un archivado ya salió de la lista: no se le vuelve a sugerir archivarlo. */
export const MOTIVO_ARTICULO_EN_USO_ARCHIVADO = 'Está usado en reparaciones o ventas, por eso no se puede eliminar.';

export const AYUDA_STOCK_MINIMO =
  'Te avisamos cuando el stock llegue a este número. Dejalo en 0 para no recibir avisos.';

export const AVISO_ARCHIVADOS =
  'Los archivados no aparecen en la lista, al vender ni al elegir repuestos. Siguen en sus reparaciones, en sus ventas y en el historial.';

export const AVISO_STOCK_BAJO =
  'Artículos con stock igual o menor a su mínimo. Un mínimo de 0 no genera avisos. Se muestran todos juntos, sin páginas.';

export const AVISO_PRECIOS_ATRASADOS =
  'Artículos que vendés más de un 5 % por debajo del precio sugerido.';

/** Nombre de cada movimiento del historial, tal como lo ve el taller. */
export const ETIQUETA_MOVIMIENTO: Record<TipoMovimientoStock, string> = {
  STOCK_INICIAL: 'Stock inicial',
  AJUSTE: 'Ajuste',
  REPUESTO_AGREGADO: 'Usado en reparación',
  REPUESTO_MODIFICADO: 'Cambio en reparación',
  REPUESTO_QUITADO: 'Quitado de reparación',
  DEVUELTO_AL_CANCELAR: 'Devuelto al cancelar',
  VENTA: 'Vendido',
  VENTA_ANULADA: 'Devuelto por anular una venta',
};
