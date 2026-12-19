import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../axios';
import { queryKeys } from '../queryKeys';
import type { PreciosConfig } from '../../types';

/**
 * Dólar en uso y recargo del taller. Solo para administradores: el que llama pasa `enabled`
 * en falso para un empleado, que nunca la pide. Un fallo no muestra aviso: cada pantalla lo explica en su lugar.
 */
export const usePreciosConfigQuery = (enabled: boolean) => useQuery({
  queryKey: queryKeys.precios.config,
  queryFn: async ({ signal }) => {
    const { data } = await apiClient.get<PreciosConfig>('/precios/config', { signal, errorMode: 'inline' });
    return data;
  },
  enabled,
});
