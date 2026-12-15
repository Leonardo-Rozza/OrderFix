import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../../api/axios';
import type { Cliente, ClienteCreate, ClienteUpdate } from '../types';
import { getErrorMessage, showError, showSuccess } from '../../../utils/toast';
import { reconcileClienteChanged } from '../../../api/cacheConsistency';
import { hasApiErrorCode } from '../../../api/errors';
import { queryKeys } from '../../../api/queryKeys';

// Crear cliente
const createCliente = async (cliente: ClienteCreate): Promise<Cliente> => {
  const { data } = await apiClient.post<Cliente>('/clientes', cliente);
  return data;
};

// Actualizar cliente
const updateCliente = async (cliente: ClienteUpdate): Promise<Cliente> => {
  const { id, ...body } = cliente;
  const { data } = await apiClient.put<Cliente>(`/clientes/${id}`, body);
  return data;
};

// Eliminar cliente
const deleteCliente = async (id: number): Promise<void> => {
  await apiClient.delete(`/clientes/${id}`);
};

// Hook para crear cliente
export const useCreateClienteMutation = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: createCliente,
    onSuccess: async (cliente) => {
      await reconcileClienteChanged(queryClient, { type: 'created', cliente });
      showSuccess('Cliente creado correctamente');
    },
    onError: (error) => {
      showError(getErrorMessage(error, 'No se pudo crear el cliente'));
    },
  });
};

// Hook para actualizar cliente
export const useUpdateClienteMutation = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: updateCliente,
    onSuccess: async (cliente) => {
      await reconcileClienteChanged(queryClient, { type: 'updated', cliente });
      showSuccess('Cliente actualizado');
    },
    onError: (error) => {
      showError(getErrorMessage(error, 'No se pudo actualizar el cliente'));
    },
  });
};

// Hook para eliminar cliente
export const useDeleteClienteMutation = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: deleteCliente,
    onSuccess: async (_data, clienteId) => {
      await reconcileClienteChanged(queryClient, { type: 'deleted', clienteId });
      showSuccess('Cliente eliminado');
    },
    onError: (error) => {
      // Si ahora tiene equipos, la lista y la ficha todavía lo mostraban como eliminable: se vuelven a leer.
      if (hasApiErrorCode(error, 'CLIENTE_CON_EQUIPOS')) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.clientes.all });
        void queryClient.invalidateQueries({ queryKey: queryKeys.clientes.details });
        void queryClient.invalidateQueries({ queryKey: queryKeys.equipos.all });
      }
      showError(getErrorMessage(error, 'No se pudo eliminar el cliente'));
    },
  });
};
