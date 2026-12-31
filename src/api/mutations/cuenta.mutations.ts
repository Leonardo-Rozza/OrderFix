import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../axios';
import { queryKeys } from '../queryKeys';
import { PERFIL_KEY } from '../queries/perfil.queries';
import { getApiErrorBody } from '../errors';
import { authStore } from '../../store/auth.store';
import { noteTokenReceipt } from '../../utils/serverClock';
import { getErrorMessage, showError, showSuccess } from '../../utils/toast';
import type { AuthResponse } from '../../types';

/** El usuario cambia su propio nombre. */
export const useUpdateNombrePerfilMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (username: string) => {
      await apiClient.patch('/perfil', { username });
    },
    onSuccess: () => {
      // Cuenta lee el perfil de su propia consulta de sesión; el listado de empleados también muestra el nombre.
      void queryClient.invalidateQueries({ queryKey: PERFIL_KEY });
      void queryClient.invalidateQueries({ queryKey: ['account-session'] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.usuarios.all });
      showSuccess('Guardamos tu nombre');
    },
    onError: (error) => showError(getErrorMessage(error, 'No se pudo guardar el nombre')),
  });
};

/** El titular cambia el nombre del taller. */
export const useUpdateNombreTallerMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (nombre: string) => {
      await apiClient.patch('/taller/nombre', { nombre });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: PERFIL_KEY });
      void queryClient.invalidateQueries({ queryKey: ['account-session'] });
      // Los resúmenes ya abiertos llevan el nombre del taller.
      void queryClient.invalidateQueries({ queryKey: queryKeys.resumenes.all });
      showSuccess('Guardamos el nombre del taller');
    },
    onError: (error) => showError(getErrorMessage(error, 'No se pudo guardar el nombre del taller')),
  });
};

/** El titular cambia el teléfono público del taller (el link de seguimiento arma sus botones con él). */
export const useUpdateTelefonoTallerMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (telefono: string) => {
      await apiClient.patch('/taller/telefono', { telefono });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: PERFIL_KEY });
      void queryClient.invalidateQueries({ queryKey: ['account-session'] });
      showSuccess('Guardamos el teléfono del taller');
    },
    onError: (error) => showError(getErrorMessage(error, 'No se pudo guardar el teléfono')),
  });
};

/**
 * Cambia la contraseña. El servidor cierra las otras sesiones y devuelve una sesión nueva:
 * se reemplaza el token guardado para que esta siga abierta.
 */
export const useCambiarPasswordMutation = () => {
  return useMutation({
    mutationFn: async (payload: { passwordActual: string; nuevaPassword: string }) => {
      const { data } = await apiClient.post<AuthResponse>('/cuenta/password', payload);
      return data;
    },
    retry: false,
    gcTime: 0,
    onSuccess: (data) => {
      noteTokenReceipt(data.token);
      authStore.getState().renewSession(data.token, data.email, data.emailVerificado);
      showSuccess('Cambiaste tu contraseña. Cerramos tus otras sesiones.');
    },
    onError: (error) => {
      // El formulario explica estos dos junto al campo.
      const code = getApiErrorBody(error)?.code;
      if (code === 'PASSWORD_ACTUAL_INCORRECTA' || code === 'PASSWORD_DEMASIADO_LARGA') return;
      showError(getErrorMessage(error, 'No se pudo cambiar la contraseña'));
    },
  });
};
