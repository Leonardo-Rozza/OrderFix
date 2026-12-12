import { queryOptions, useQuery } from '@tanstack/react-query';
import { apiClient } from '../axios';
import { queryKeys } from '../queryKeys';
import type { DashboardStats } from '../../types';

// Métricas del taller calculadas por el backend
const fetchDashboard = async (errorMode?: 'inline'): Promise<DashboardStats> => {
  const { data } = await apiClient.get<DashboardStats>('/dashboard', { errorMode });
  return data;
};

/** Definición única de las métricas; la precarga pasa `inline` para que un fallo no muestre toast. */
export const dashboardQueryOptions = (errorMode?: 'inline') => queryOptions({
  queryKey: queryKeys.dashboard.all,
  queryFn: () => fetchDashboard(errorMode),
});

export const useDashboardQuery = (errorMode?: 'inline') => {
  return useQuery(dashboardQueryOptions(errorMode));
};
