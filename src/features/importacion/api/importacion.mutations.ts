import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../../api/axios';
import { invalidarInventario } from '../../../api/mutations/inventario.mutations';
import type { FilaRevisada, LecturaExcel, OpcionesImportacion, ResultadoImportacion } from '../types';

const URL = '/inventario/importacion';
// Sin tipo fijo: el navegador agrega el multipart con su separador. El error se muestra en la pantalla, no en un aviso.
const MULTIPART = { headers: { 'Content-Type': false }, errorMode: 'inline' } as const;

interface Pedido {
  archivo: File;
  opciones: OpcionesImportacion;
}

const formulario = (archivo: File, opciones?: OpcionesImportacion) => {
  const datos = new FormData();
  datos.append('file', archivo);
  if (opciones) datos.append('opciones', new Blob([JSON.stringify(opciones)], { type: 'application/json' }));
  return datos;
};

export const useLeerExcelMutation = () => useMutation({
  mutationFn: async ({ archivo, hoja }: { archivo: File; hoja?: number }) =>
    (await apiClient.post<LecturaExcel>(`${URL}/lectura`, formulario(archivo), { ...MULTIPART, params: { hoja } })).data,
});

export const useRevisarExcelMutation = () => useMutation({
  mutationFn: async ({ archivo, opciones }: Pedido) =>
    (await apiClient.post<{ filas: FilaRevisada[] }>(`${URL}/revision`, formulario(archivo, opciones), MULTIPART)).data.filas,
});

export const useImportarExcelMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ archivo, opciones }: Pedido) =>
      (await apiClient.post<ResultadoImportacion>(URL, formulario(archivo, opciones), MULTIPART)).data,
    onSuccess: () => invalidarInventario(qc),
  });
};
