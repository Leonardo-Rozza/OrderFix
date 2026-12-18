import type { Rol } from '../types';

/** Un solo nombre por rol en toda la interfaz. */
export const nombreDeRol = (role: Rol | null | undefined): string => {
  if (role === 'ADMIN') return 'Titular';
  if (role === 'USER') return 'Empleado';
  return 'Usuario';
};
