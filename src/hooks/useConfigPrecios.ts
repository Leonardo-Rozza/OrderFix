import { usePreciosConfigQuery } from '../api/queries/precios.queries';
import type { EstadoDolar } from '../components/CostoConMoneda';

/**
 * Dólar en uso y recargo para los formularios de costo. Solo se pide si `enabled` (administrador con el
 * formulario abierto); un empleado nunca la pide. `recargo` es undefined mientras no se sabe.
 */
export const useConfigPrecios = (enabled: boolean) => {
  const query = usePreciosConfigQuery(enabled);
  const estadoDolar: EstadoDolar = query.data ? 'listo' : query.isError ? 'error' : 'cargando';
  return {
    dolar: query.data?.dolar ?? null,
    recargo: query.data ? query.data.recargo : undefined,
    estadoDolar,
  };
};
