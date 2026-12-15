import { describe, expect, it } from 'vitest';
import {
  MOTIVO_CLIENTE_CON_EQUIPOS,
  MOTIVO_ELIMINAR_CLIENTE_SOLO_ADMIN,
  MOTIVO_ELIMINAR_EQUIPO_SOLO_ADMIN,
  MOTIVO_EQUIPO_CON_REPARACIONES,
  motivoNoEliminarCliente,
  motivoNoEliminarEquipo,
} from './clientesReglas';

describe('motivoNoEliminarCliente', () => {
  it('un no administrador recibe el motivo de permisos antes que cualquier otro', () => {
    expect(motivoNoEliminarCliente({ isAdmin: false, equiposCount: 3 })).toBe(MOTIVO_ELIMINAR_CLIENTE_SOLO_ADMIN);
  });

  it('un cliente con equipos no se puede eliminar', () => {
    expect(motivoNoEliminarCliente({ isAdmin: true, equiposCount: 2 })).toBe(MOTIVO_CLIENTE_CON_EQUIPOS);
  });

  it('sin equipos, o con la cuenta todavía desconocida, se ofrece eliminar', () => {
    expect(motivoNoEliminarCliente({ isAdmin: true, equiposCount: 0 })).toBeNull();
    expect(motivoNoEliminarCliente({ isAdmin: true, equiposCount: undefined })).toBeNull();
  });
});

describe('motivoNoEliminarEquipo', () => {
  it('un no administrador recibe el motivo de permisos', () => {
    expect(motivoNoEliminarEquipo({ isAdmin: false, reparacionesCount: 0 })).toBe(MOTIVO_ELIMINAR_EQUIPO_SOLO_ADMIN);
  });

  it('un equipo con reparaciones queda en el historial', () => {
    expect(motivoNoEliminarEquipo({ isAdmin: true, reparacionesCount: 1 })).toBe(MOTIVO_EQUIPO_CON_REPARACIONES);
  });

  it('sin reparaciones se puede eliminar', () => {
    expect(motivoNoEliminarEquipo({ isAdmin: true, reparacionesCount: 0 })).toBeNull();
    expect(motivoNoEliminarEquipo({ isAdmin: true, reparacionesCount: undefined })).toBeNull();
  });
});
