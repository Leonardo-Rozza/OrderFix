import { queryOptions, useQuery } from '@tanstack/react-query';
import { apiClient } from '../axios';
import { queryKeys } from '../queryKeys';
import type { GananciasMes } from '../../features/ganancias/types';

const fetchGanancias = async (mes: string, errorMode?: 'inline'): Promise<GananciasMes> => {
  const { data } = await apiClient.get<GananciasMes>('/ganancias', { params: { mes }, errorMode });
  return data;
};

/** Definición única del mes; la página y la precarga comparten la misma clave. */
export const gananciasQueryOptions = (mes: string, errorMode?: 'inline') => queryOptions({
  queryKey: queryKeys.ganancias.mes(mes),
  queryFn: () => fetchGanancias(mes, errorMode),
});

export const useGananciasQuery = (mes: string, enabled = true) =>
  useQuery({ ...gananciasQueryOptions(mes, 'inline'), enabled });
