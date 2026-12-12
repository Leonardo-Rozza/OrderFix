import { queryOptions, useQuery } from '@tanstack/react-query';
import { apiClient } from '../axios';
import { unwrapList, type Page } from '../pagination';
import { queryKeys } from '../queryKeys';
import type { Usuario } from '../../types';

// Empleados del taller (solo ADMIN)
const fetchUsuarios = async (errorMode?: 'inline'): Promise<Usuario[]> => {
  const { data } = await apiClient.get<Usuario[] | Page<Usuario>>('/usuarios', { errorMode });
  return unwrapList(data);
};

/** Definición única del listado; la precarga pasa `inline` para que un fallo no muestre toast. */
export const usuariosQueryOptions = (errorMode?: 'inline') => queryOptions({
  queryKey: queryKeys.usuarios.all,
  queryFn: () => fetchUsuarios(errorMode),
});

export const useUsuariosQuery = (enabled = true) => {
  return useQuery({ ...usuariosQueryOptions(), enabled });
};
