import { toast } from 'react-hot-toast';
import axios from 'axios';
import { getApiErrorBody, mensajeDeCodigo, MENSAJE_INVENTARIO_PRO } from '../api/errors';
import { conCodigoDeAyuda, ETIQUETA_CODIGO } from '../api/supportCode';

export const showSuccess = (message: string) => toast.success(message);
/** Con código dura más: hay que llegar a copiarlo. */
export const showError = (message: string) =>
  message.includes(ETIQUETA_CODIGO) ? toast.error(message, { duration: 12_000 }) : toast.error(message);
export const showInfo = (message: string) => toast(message);

const mensajeDeError = (error: unknown, fallback: string) => {
  // Un código de dominio conocido tiene un mensaje propio; nunca se muestra el texto crudo del servidor.
  const body = getApiErrorBody(error);
  const porCodigo = mensajeDeCodigo(body?.code, body?.details);
  if (porCodigo) return porCodigo;
  if (axios.isAxiosError(error) && error.response?.status === 402 && !body?.message && !body?.error && !body?.detail) {
    return MENSAJE_INVENTARIO_PRO;
  }

  if (error && typeof error === 'object' && 'response' in error) {
    const axiosError = error as { response?: { data?: { message?: string; error?: string; detail?: string } } };
    return (
      axiosError.response?.data?.message ||
      axiosError.response?.data?.error ||
      axiosError.response?.data?.detail ||
      fallback
    );
  }

  if (error && typeof error === 'object' && 'message' in error) {
    return (error as { message?: string }).message || fallback;
  }

  return fallback;
};

export const getErrorMessage = (error: unknown, fallback = 'Ocurrió un error. Intentá de nuevo.') =>
  conCodigoDeAyuda(mensajeDeError(error, fallback), error);
