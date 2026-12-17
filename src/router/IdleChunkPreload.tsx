import { useEffect } from 'react';
import { isNavItemVisible, navItems } from '../config/nav';
import { useAuth } from '../store/auth.store';
import { useEmpleadosVenCaja } from '../hooks/useEmpleadosVenCaja';
import type { Funciones } from '../types';
import { preloadSectionChunks, saveDataEnabled, whenIdle } from './prefetch';

/**
 * Con la sesión ya validada, baja en segundo plano los chunks de las secciones
 * del menú. Sólo código, nunca datos. Vive en el guard persistente: se monta
 * una vez y no por cada navegación. Recibe el plan ya leído para no sumar un
 * observador más a la consulta de suscripción.
 */
export const IdleChunkPreload = ({ funciones }: { funciones: Partial<Funciones> | undefined }) => {
  const { isAdmin } = useAuth();
  const empleadosVenCaja = useEmpleadosVenCaja();
  const access = { inventario: funciones?.inventario === true, cobros: funciones?.cobros === true };
  const paths = navItems
    .filter((item) => !item.soon && isNavItemVisible(item, { isAdmin, funciones: access, empleadosVenCaja }))
    .map((item) => item.path)
    .join(',');

  useEffect(() => {
    if (saveDataEnabled()) return undefined;
    return whenIdle(() => preloadSectionChunks(paths.split(',')));
  }, [paths]);

  return null;
};
