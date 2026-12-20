import { useCallback, useRef } from 'react';
import { useRegistrarAvisoMutation } from '../api/avisos.mutations';
import { abrirPestanaVacia } from '../api/whatsapp';
import type { AvisoRegistrado, CanalAviso } from '../types';

/**
 * Registra un aviso al cliente. Para WhatsApp abre la pestaña dentro del click (antes de cualquier
 * espera) y la mutation la redirige o la cierra. Un segundo click mientras se registra no hace nada.
 * Devuelve `null` si no se registró: el error ya se mostró.
 */
export const useAvisarCliente = () => {
  const mutation = useRegistrarAvisoMutation();
  const { mutateAsync } = mutation;
  const enCurso = useRef(false);

  const registrar = useCallback(
    async (reparacionId: number, canal: Exclude<CanalAviso, 'EMAIL'>): Promise<AvisoRegistrado | null> => {
      if (enCurso.current) return null;
      enCurso.current = true;
      const ventana = canal === 'WHATSAPP' ? abrirPestanaVacia() : undefined;
      try {
        return await mutateAsync({ reparacionId, canal, ventana });
      } catch {
        return null;
      } finally {
        enCurso.current = false;
      }
    },
    [mutateAsync],
  );

  return { registrar, pending: mutation.isPending };
};
