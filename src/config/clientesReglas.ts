/** Textos de las reglas de clientes y equipos. Los usa la pantalla (antes de actuar) y los mensajes de error (después). */

export const MOTIVO_ELIMINAR_CLIENTE_SOLO_ADMIN = 'Solo un administrador puede eliminar clientes.';

export const MOTIVO_ELIMINAR_EQUIPO_SOLO_ADMIN = 'Solo un administrador puede eliminar equipos.';

export const MOTIVO_CLIENTE_CON_EQUIPOS =
  'Tiene equipos cargados. Para eliminarlo, primero eliminá sus equipos o pasalos a otro cliente.';

export const MOTIVO_EQUIPO_CON_REPARACIONES =
  'Tiene reparaciones registradas, así que no se puede eliminar: queda en el historial.';

export const MENSAJE_TELEFONO_DUPLICADO =
  'Ya hay un cliente con ese teléfono (aunque esté escrito distinto). Buscalo en Clientes.';

export const MENSAJE_EMAIL_DUPLICADO = 'Ya hay un cliente con ese email.';

/** Por qué no se puede eliminar el cliente, o `null` si se puede. Con la cuenta todavía desconocida se ofrece y el servidor decide. */
export const motivoNoEliminarCliente = (
  { isAdmin, equiposCount }: { isAdmin: boolean; equiposCount: number | undefined },
): string | null => {
  if (!isAdmin) return MOTIVO_ELIMINAR_CLIENTE_SOLO_ADMIN;
  return (equiposCount ?? 0) > 0 ? MOTIVO_CLIENTE_CON_EQUIPOS : null;
};

/** Por qué no se puede eliminar el equipo, o `null` si se puede. */
export const motivoNoEliminarEquipo = (
  { isAdmin, reparacionesCount }: { isAdmin: boolean; reparacionesCount: number | undefined },
): string | null => {
  if (!isAdmin) return MOTIVO_ELIMINAR_EQUIPO_SOLO_ADMIN;
  return (reparacionesCount ?? 0) > 0 ? MOTIVO_EQUIPO_CON_REPARACIONES : null;
};
