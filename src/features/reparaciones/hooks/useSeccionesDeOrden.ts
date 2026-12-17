import { useCobrosQuery } from '../../../api/queries/cobros.queries';
import { usePresupuestosQuery } from '../../../api/queries/presupuestos.queries';
import { useRepuestosPorReparacionQuery } from '../../../api/queries/repuestos.queries';
import { useFunciones } from '../../../api/queries/suscripcion.queries';

/**
 * Datos de las secciones del detalle (repuestos, presupuestos y cobros). Cada
 * sección carga y falla por separado; los cobros se leen siempre que el taller los tenga o esté en solo lectura.
 */
export const useSeccionesDeOrden = (reparacionId: number) => {
  const repuestos = useRepuestosPorReparacionQuery(reparacionId);
  const presupuestos = usePresupuestosQuery(reparacionId);
  const { cobros: cobrosHabilitado, soloLectura } = useFunciones();
  // Sin PRO los cobros ya cargados se leen (D1): la sección se muestra y sus acciones quedan bloqueadas.
  const cobrosSoloLectura = !cobrosHabilitado && soloLectura === true;
  const cobrosVisible = cobrosHabilitado || cobrosSoloLectura;
  const cobros = useCobrosQuery(cobrosVisible ? reparacionId : undefined);

  return { repuestos, presupuestos, cobros, cobrosHabilitado, cobrosSoloLectura, cobrosVisible };
};
