import { useCobrosQuery } from '../../../api/queries/cobros.queries';
import { usePresupuestosQuery } from '../../../api/queries/presupuestos.queries';
import { useRepuestosPorReparacionQuery } from '../../../api/queries/repuestos.queries';
import { useFunciones } from '../../../api/queries/suscripcion.queries';

/**
 * Datos de las secciones del detalle (repuestos, presupuestos y cobros). Cada
 * sección carga y falla por separado; los cobros sólo existen en planes que los incluyen.
 */
export const useSeccionesDeOrden = (reparacionId: number) => {
  const repuestos = useRepuestosPorReparacionQuery(reparacionId);
  const presupuestos = usePresupuestosQuery(reparacionId);
  const { cobros: cobrosHabilitado } = useFunciones();
  const cobros = useCobrosQuery(cobrosHabilitado ? reparacionId : undefined);

  return { repuestos, presupuestos, cobros, cobrosHabilitado };
};
