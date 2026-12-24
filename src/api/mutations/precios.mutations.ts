import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../axios';
import { queryKeys } from '../queryKeys';
import type { PreciosConfig, PreciosConfigUpdate } from '../../types';
import { getErrorMessage, showError, showSuccess } from '../../utils/toast';

const guardarPreciosConfig = async (body: PreciosConfigUpdate): Promise<PreciosConfig> => {
  const { data } = await apiClient.put<PreciosConfig>('/precios/config', body, { errorMode: 'inline' });
  return data;
};

/**
 * Cambiar el dólar o el recargo mueve el costo en pesos de los artículos cargados en dólares y su
 * precio sugerido: se vuelven a leer el inventario (listas, atrasados y opciones), los repuestos,
 * las reparaciones y la ganancia del mes.
 */
export const useGuardarPreciosConfigMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: guardarPreciosConfig,
    onSuccess: (config) => {
      queryClient.setQueryData(queryKeys.precios.config, config);
      for (const queryKey of [
        queryKeys.inventario.all,
        queryKeys.repuestos.all,
        queryKeys.repuestos.details,
        queryKeys.reparaciones.all,
        queryKeys.reparaciones.details,
        queryKeys.ganancias.all,
        queryKeys.reportes.all,
        queryKeys.dashboard.all,
      ]) {
        queryClient.invalidateQueries({ queryKey });
      }
      showSuccess('Guardamos tu configuración de precios');
    },
    onError: (error) => showError(getErrorMessage(error, 'No pudimos guardar la configuración de precios')),
  });
};
