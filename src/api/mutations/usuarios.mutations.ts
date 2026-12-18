import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../axios';
import { queryKeys } from '../queryKeys';
import type { Usuario, UsuarioCreate, UsuarioUpdate } from '../../types';
import { getApiErrorBody } from '../errors';
import { getErrorMessage, showError, showSuccess } from '../../utils/toast';

// Crear empleado
const createUsuario = async (usuario: UsuarioCreate): Promise<Usuario> => {
  const { data } = await apiClient.post<Usuario>('/usuarios', usuario);
  return data;
};

// Actualizar estado, nombre o email
const updateUsuario = async ({ id, ...cambios }: UsuarioUpdate & { id: number }): Promise<Usuario> => {
  const { data } = await apiClient.patch<Usuario>(`/usuarios/${id}`, cambios);
  return data;
};

export const useCreateUsuarioMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createUsuario,
    onSuccess: (usuario) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.usuarios.all });
      showSuccess(`Le mandamos la invitación a ${usuario.email}`);
    },
    onError: (error) => {
      // Este se muestra junto al campo del formulario.
      if (getApiErrorBody(error)?.code === 'EMAIL_EN_USO') return;
      showError(getErrorMessage(error, 'No se pudo invitar al empleado'));
    },
  });
};

export const useUpdateUsuarioMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateUsuario,
    onSuccess: (usuario, cambios) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.usuarios.all });
      if (cambios.email !== undefined) {
        showSuccess(`Corregimos el email y le mandamos la invitación a ${usuario.email}`);
      } else if (cambios.username !== undefined) {
        showSuccess(`Guardamos el nombre de ${usuario.username}`);
      } else {
        showSuccess(`${usuario.username} ${usuario.active ? 'activado' : 'desactivado'}`);
      }
    },
    onError: (error) => {
      // El formulario de edición los muestra junto al campo del email.
      const code = getApiErrorBody(error)?.code;
      if (code === 'EMAIL_EN_USO' || code === 'EMAIL_NO_EDITABLE') return;
      showError(getErrorMessage(error, 'No se pudo actualizar el empleado'));
    },
  });
};

export const useReenviarInvitacionMutation = () => {
  return useMutation({
    mutationFn: async ({ id }: { id: number; email: string }) => {
      await apiClient.post(`/usuarios/${id}/invitacion`);
    },
    onSuccess: (_data, { email }) => showSuccess(`Le mandamos la invitación de nuevo a ${email}`),
    onError: (error) => showError(getErrorMessage(error, 'No se pudo reenviar la invitación')),
  });
};
