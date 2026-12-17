import { useQuery } from '@tanstack/react-query';
import { fetchPerfil, PERFIL_KEY } from '../api/queries/perfil.queries';

/**
 * Interruptor del taller "los empleados ven la caja del día", leído del perfil ya
 * cargado por la identidad de sesión. No dispara su propia petición: sin perfil
 * en caché el interruptor se considera apagado.
 */
export const useEmpleadosVenCaja = () => {
  const { data } = useQuery({
    queryKey: PERFIL_KEY,
    queryFn: ({ signal }) => fetchPerfil(signal),
    enabled: false,
  });
  return data?.taller.empleadosVenCajaDelDia === true;
};
