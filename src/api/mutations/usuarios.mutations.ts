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

// Actualizar rol / activo
const updateUsuario = async ({ id, ...cambios }: UsuarioUpdate & { id: number }): Promise<Usuario> => {
  const { data } = await apiClient.patch<Usuario>(`/usuarios/${id}`, cambios);
  return data;
};

export const useCreateUsuarioMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createUsuario,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.usuarios.all });
      showSuccess('Empleado creado');
    },
    onError: (error) => {
      // Estos dos se muestran junto al campo del formulario.
      const code = getApiErrorBody(error)?.code;
      if (code === 'EMAIL_EN_USO' || code === 'PASSWORD_DEMASIADO_LARGA') return;
      showError(getErrorMessage(error, 'No se pudo crear el empleado'));
    },
  });
};

export const useUpdateUsuarioMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateUsuario,
    onSuccess: (usuario) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.usuarios.all });
      showSuccess(`${usuario.username} ${usuario.active ? 'activado' : 'desactivado'}`);
    },
    onError: (error) => showError(getErrorMessage(error, 'No se pudo actualizar el empleado')),
  });
};
