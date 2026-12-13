import { apiClient } from '../../../api/axios';
import type { WhatsappLink } from '../types';

/**
 * El backend arma el mensaje y el link de seguimiento. La pestaña se abre en
 * el click (gesto del usuario) y se redirige cuando llega la URL.
 */
export const avisarPorWhatsapp = async (reparacionId: number): Promise<void> => {
  const win = window.open('', '_blank');
  try {
    const { data } = await apiClient.get<WhatsappLink>(`/reparaciones/${reparacionId}/whatsapp`);
    if (win) win.location.href = data.url;
    else window.location.href = data.url;
  } catch {
    // El interceptor de axios ya mostró el toast del error (es un GET);
    // acá solo cerramos la pestaña vacía que habíamos abierto.
    win?.close();
  }
};
