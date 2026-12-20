import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../../api/axios';
import { reconcileAvisoChanged } from '../../../api/cacheConsistency';
import { getErrorMessage, showError } from '../../../utils/toast';
import { irAWhatsapp } from './whatsapp';
import type { AvisoRegistrado, CanalAviso } from '../types';

interface RegistrarAviso {
  reparacionId: number;
  /** El email lo registra el backend: desde acá sólo WhatsApp o a mano. */
  canal: Exclude<CanalAviso, 'EMAIL'>;
  /** Pestaña abierta en el click para WhatsApp: se redirige apenas llega la URL, o se cierra si falla. */
  ventana?: Window | null;
}

interface DeshacerAviso {
  reparacionId: number;
  avisoId: number;
}

// Un solo llamado registra el aviso y arma el mensaje: los dos hablan del mismo estado.
const registrarAviso = async ({ reparacionId, canal, ventana }: RegistrarAviso): Promise<AvisoRegistrado> => {
  try {
    const { data } = await apiClient.post<AvisoRegistrado>(`/reparaciones/${reparacionId}/avisos`, { canal });
    if (canal === 'WHATSAPP') irAWhatsapp(ventana, data.whatsapp?.url);
    return data;
  } catch (error) {
    ventana?.close();
    throw error;
  }
};

const deshacerAviso = async ({ reparacionId, avisoId }: DeshacerAviso): Promise<void> => {
  await apiClient.delete(`/reparaciones/${reparacionId}/avisos/${avisoId}`);
};

export const useRegistrarAvisoMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: registrarAviso,
    // Se espera el refresco: cuando la mutation termina, la fila ya salió de la lista.
    onSuccess: (_data, { reparacionId }) => reconcileAvisoChanged(queryClient, reparacionId),
    onError: (error) => {
      showError(getErrorMessage(error, 'No pudimos registrar el aviso. No se guardó nada.'));
    },
  });
};

export const useDeshacerAvisoMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deshacerAviso,
    onSuccess: (_data, { reparacionId }) => reconcileAvisoChanged(queryClient, reparacionId),
    onError: (error) => {
      showError(getErrorMessage(error, 'No pudimos deshacer el aviso.'));
    },
  });
};
