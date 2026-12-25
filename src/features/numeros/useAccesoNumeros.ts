import { usePerfilQuery } from '../../api/queries/perfil.queries';
import { useFunciones } from '../../api/queries/suscripcion.queries';
import { useAuth } from '../../store/auth.store';

/** What this person can see in Números: the plan, the role and the workshop switch decide it. */
export const useAccesoNumeros = () => {
  const { cobros, arqueos, soloLectura } = useFunciones();
  // Without PRO Cobros can be read (D1) but nothing changes from here.
  const lecturaPlan = !cobros && soloLectura === true;
  const cobrosHabilitado = cobros || lecturaPlan;
  const { isAdmin } = useAuth();
  const perfil = usePerfilQuery();
  // An employee only gets in when the workshop turned the switch on, and then sees today only.
  const soloHoy = !isAdmin && perfil.data?.taller.empleadosVenCajaDelDia === true;
  return { isAdmin, cobrosHabilitado, lecturaPlan, conCierre: arqueos || soloLectura === true, soloHoy, perfil, puedeVerCobros: isAdmin || soloHoy };
};
