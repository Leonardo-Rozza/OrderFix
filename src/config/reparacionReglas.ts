/** Textos de las reglas de una orden. Los usan la pantalla (antes de actuar) y los mensajes de error (después). */

export const MOTIVO_ORDEN_CERRADA =
  'Las reparaciones entregadas, canceladas o abandonadas no se editan, para que el historial y lo cobrado queden como estaban.';

export const MOTIVO_NO_ELIMINABLE =
  'Solo se eliminan reparaciones recién ingresadas, sin cobros, presupuestos ni repuestos. Para sacarla del tablero, cancelala.';

/** Una orden cerrada no se puede cancelar, así que no se le sugiere. */
export const MOTIVO_NO_ELIMINABLE_CERRADA =
  'Solo se eliminan reparaciones recién ingresadas, sin cobros, presupuestos ni repuestos.';

export const MOTIVO_REPUESTOS_PRESUPUESTOS_CERRADA =
  'La reparación está cerrada: no se agregan ni cambian repuestos ni presupuestos, para que lo cobrado quede como estaba.';

export const AYUDA_PRECIO_FINAL = 'Usá $0 para garantías o trabajos sin cargo.';

export const ORDEN_CERRADA_SIN_CAMBIOS = 'Reparación cerrada: no cambia más de estado.';

export const MOTIVO_FOTOS_INGRESO_ENTREGADA = 'La reparación ya se entregó: las fotos de cómo llegó quedan como están.';

export const MOTIVO_FOTOS_CERRADA = 'La reparación está cerrada: las fotos se pueden ver, pero no agregar ni eliminar.';
