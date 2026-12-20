import { queryOptions, useQuery } from '@tanstack/react-query';
import { apiClient } from '../axios';
import { queryKeys } from '../queryKeys';
import type { CajaResumen, CobrosReparacion, ResumenDigital } from '../../types';

// Cobros + resumen de una reparación
const fetchCobros = async (reparacionId: number): Promise<CobrosReparacion> => {
  const { data } = await apiClient.get<CobrosReparacion>(`/reparaciones/${reparacionId}/cobros`);
  return data;
};

export const useCobrosQuery = (reparacionId: number | undefined) => {
  return useQuery({
    queryKey: queryKeys.cobros.byReparacion(reparacionId),
    queryFn: () => fetchCobros(reparacionId as number),
    enabled: !!reparacionId,
  });
};

// Resumen operativo autenticado. La key histórica evita duplicar la caché.
export const fetchResumenDigital = async (
  reparacionId: number,
  signal?: AbortSignal,
): Promise<ResumenDigital> => {
  const { data } = await apiClient.get<ResumenDigital>(
    `/reparaciones/${reparacionId}/resumen-digital`,
    { signal, errorMode: 'inline' },
  );
  return data;
};

export const useResumenDigitalQuery = (reparacionId: number | undefined) => {
  return useQuery({
    queryKey: queryKeys.resumenes.byReparacion(reparacionId),
    queryFn: ({ signal }) => fetchResumenDigital(reparacionId as number, signal),
    enabled: !!reparacionId,
  });
};

/** @deprecated El alias comparte hook, endpoint canónico y caché. */
export const useReciboQuery = useResumenDigitalQuery;

// Caja por período (sin params = hoy)
const fetchCaja = async (rango: { desde?: string; hasta?: string }, errorMode?: 'inline'): Promise<CajaResumen> => {
  const { data } = await apiClient.get<CajaResumen>('/caja', { params: rango, errorMode });
  return data;
};

/** Definición única de la caja por período; la precarga pasa `inline` para que un fallo no muestre toast. */
export const cajaQueryOptions = (rango: { desde?: string; hasta?: string }, errorMode?: 'inline') => queryOptions({
  queryKey: queryKeys.caja.range(rango),
  queryFn: () => fetchCaja(rango, errorMode),
});

export const useCajaQuery = (rango: { desde?: string; hasta?: string }, enabled = true) => {
  // El fallo es inline: la pantalla lo explica (un período que la API rechaza no se arregla reintentando).
  return useQuery({ ...cajaQueryOptions(rango, 'inline'), enabled });
};
