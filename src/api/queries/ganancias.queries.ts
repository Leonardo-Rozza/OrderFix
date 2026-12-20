import { queryOptions, useQuery } from '@tanstack/react-query';
import { apiClient } from '../axios';
import { queryKeys } from '../queryKeys';
import type { GananciasMes } from '../../features/ganancias/types';

/** Un mes entero (`YYYY-MM`) o un rango de días (`YYYY-MM-DD`, ambos extremos incluidos). */
export type PeriodoGanancias = { mes: string; inflacionEstimada?: boolean } | { desde: string; hasta: string };

const fetchGanancias = async (periodo: PeriodoGanancias, errorMode?: 'inline'): Promise<GananciasMes> => {
  // `inflacionEstimada` viaja solo cuando es true: apagado es lo mismo que no mandarlo.
  const params = 'mes' in periodo && !periodo.inflacionEstimada ? { mes: periodo.mes } : periodo;
  const { data } = await apiClient.get<GananciasMes>('/ganancias', { params, errorMode });
  return data;
};

/** Definición única del período; la página y la precarga comparten la misma clave. */
export const gananciasQueryOptions = (periodo: PeriodoGanancias | string, errorMode?: 'inline') => {
  const pedido: PeriodoGanancias = typeof periodo === 'string' ? { mes: periodo } : periodo;
  return queryOptions({
    queryKey: 'mes' in pedido ? queryKeys.ganancias.mes(pedido.mes, pedido.inflacionEstimada === true) : queryKeys.ganancias.rango(pedido.desde, pedido.hasta),
    queryFn: () => fetchGanancias(pedido, errorMode),
  });
};

export const useGananciasQuery = (periodo: PeriodoGanancias | string, enabled = true) =>
  useQuery({ ...gananciasQueryOptions(periodo, 'inline'), enabled });
