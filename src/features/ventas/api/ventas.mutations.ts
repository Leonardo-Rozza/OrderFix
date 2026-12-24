import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../../api/axios';
import { reconcileVentaChanged } from '../../../api/cacheConsistency';
import { queryKeys } from '../../../api/queryKeys';
import type { ChargeSession } from '../../../utils/pendingCharge';
import type { Venta, VentaAnulacion, VentaCreate } from '../types';

/** Registra la venta. Los errores los explica la cuenta, al lado de lo que hay que corregir. */
export const useVenderMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ venta, session }: { venta: VentaCreate; session: ChargeSession }) => {
      const { data } = await apiClient.post<Venta>('/ventas', venta, { chargeSession: session });
      return data;
    },
    onSuccess: () => { void reconcileVentaChanged(queryClient); },
    // El stock o el artículo cambiaron: lo que está a la vista también quedó viejo.
    onError: () => { void queryClient.invalidateQueries({ queryKey: queryKeys.inventario.all }); },
  });
};

export const useAnularVentaMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...body }: VentaAnulacion & { id: number }) => {
      const { data } = await apiClient.post<Venta>(`/ventas/${id}/anulacion`, body);
      return data;
    },
    onSettled: () => { void reconcileVentaChanged(queryClient); },
  });
};
