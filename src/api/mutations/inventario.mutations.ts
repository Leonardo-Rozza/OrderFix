import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../axios';
import { queryKeys } from '../queryKeys';
import type { Articulo, ArticuloCreate, ArticuloUpdate, AjusteStock } from '../../types';
import { getErrorMessage, showError, showSuccess } from '../../utils/toast';
import { hasApiErrorCode } from '../errors';

const createArticulo = async (a: ArticuloCreate): Promise<Articulo> => {
  const { data } = await apiClient.post<Articulo>('/inventario', a);
  return data;
};

const updateArticulo = async ({ id, ...a }: ArticuloUpdate): Promise<Articulo> => {
  const { data } = await apiClient.put<Articulo>(`/inventario/${id}`, a);
  return data;
};

const ajustarStock = async ({ id, ...body }: AjusteStock & { id: number }): Promise<Articulo> => {
  const { data } = await apiClient.post<Articulo>(`/inventario/${id}/ajuste`, body);
  return data;
};

const deleteArticulo = async (id: number): Promise<void> => {
  await apiClient.delete(`/inventario/${id}`);
};

const archivarArticulo = async (id: number): Promise<Articulo> => {
  const { data } = await apiClient.post<Articulo>(`/inventario/${id}/archivo`);
  return data;
};

const reactivarArticulo = async (id: number): Promise<Articulo> => {
  const { data } = await apiClient.delete<Articulo>(`/inventario/${id}/archivo`);
  return data;
};

export interface AsignarCategoria {
  articuloIds: number[];
  /** `null` se la quita. */
  categoria: string | null;
}

const asignarCategoria = async (body: AsignarCategoria): Promise<{ actualizados: number; categoria: string | null }> => {
  const { data } = await apiClient.put<{ actualizados: number; categoria: string | null }>('/inventario/categorias', body);
  return data;
};

/** Todo lo que se calcula con los artículos se vuelve a leer. */
export const invalidarInventario = (qc: ReturnType<typeof useQueryClient>) => {
  qc.invalidateQueries({ queryKey: queryKeys.inventario.all });
  qc.invalidateQueries({ queryKey: queryKeys.dashboard.all });
  qc.invalidateQueries({ queryKey: queryKeys.reportes.all });
};

export const useCreateArticuloMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createArticulo,
    onSuccess: () => {
      invalidarInventario(qc);
      showSuccess('Artículo creado');
    },
    onError: (e) => showError(getErrorMessage(e, 'No se pudo crear el artículo')),
  });
};

export const useUpdateArticuloMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: updateArticulo,
    onSuccess: () => {
      invalidarInventario(qc);
      showSuccess('Artículo actualizado');
    },
    onError: (e) => showError(getErrorMessage(e, 'No se pudo actualizar el artículo')),
  });
};

export const useAjustarStockMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ajustarStock,
    onSuccess: (_, { costo, costoUsd }) => {
      invalidarInventario(qc);
      showSuccess(costo != null || costoUsd != null ? 'Stock y costo actualizados' : 'Stock actualizado');
    },
    onError: (e) => showError(getErrorMessage(e, 'No se pudo ajustar el stock')),
  });
};

export const useAsignarCategoriaMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: asignarCategoria,
    onSuccess: ({ actualizados, categoria }) => {
      invalidarInventario(qc);
      const cuantos = actualizados === 1 ? '1 artículo' : `${actualizados} artículos`;
      showSuccess(categoria ? `${cuantos} en ${categoria}` : `${cuantos} sin categoría`);
    },
    onError: (e) => showError(getErrorMessage(e, 'No se pudo cambiar la categoría')),
  });
};

export const useDeleteArticuloMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteArticulo,
    onSuccess: () => {
      invalidarInventario(qc);
      showSuccess('Artículo eliminado');
    },
    onError: (e) => {
      // Si ahora lo usa una orden, la lista todavía lo mostraba como eliminable: se vuelve a leer.
      if (hasApiErrorCode(e, 'ARTICULO_EN_USO')) qc.invalidateQueries({ queryKey: queryKeys.inventario.all });
      showError(getErrorMessage(e, 'No se pudo eliminar el artículo'));
    },
  });
};

export const useArchivarArticuloMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: archivarArticulo,
    onSuccess: () => {
      invalidarInventario(qc);
      showSuccess('Artículo archivado');
    },
    onError: (e) => showError(getErrorMessage(e, 'No se pudo archivar el artículo')),
  });
};

export const useReactivarArticuloMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: reactivarArticulo,
    onSuccess: () => {
      invalidarInventario(qc);
      showSuccess('Artículo reactivado');
    },
    onError: (e) => showError(getErrorMessage(e, 'No se pudo reactivar el artículo')),
  });
};
