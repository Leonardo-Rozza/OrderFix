import { useArticuloQuery } from '../api/queries/inventario.queries';
import { useFunciones } from '../api/queries/suscripcion.queries';
import { ConfirmDialog } from './ConfirmDialog';
import type { Repuesto } from '../types';

interface Props {
  /** El repuesto a eliminar; `null` mantiene el diálogo cerrado. */
  repuesto: Repuesto | null;
  loading: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/** Confirma la baja de un repuesto; si salió del inventario, dice cuánto stock vuelve y adónde. */
export const EliminarRepuestoDialog = ({ repuesto, loading, onConfirm, onClose }: Props) => {
  const { inventario } = useFunciones();
  const articuloId = repuesto?.articuloId ?? null;
  const articulo = useArticuloQuery(articuloId, inventario && repuesto !== null);

  let message = `¿Seguro que querés eliminar "${repuesto?.nombre}"?`;
  if (articuloId !== null) {
    const unidades = repuesto?.cantidad ?? 1;
    const destino = articulo.data?.nombre ?? 'del artículo del inventario';
    const sujeto = unidades === 1 ? 'La unidad vuelve' : `Las ${unidades} unidades vuelven`;
    message += ` ${sujeto} al stock ${articulo.data ? `de ${destino}` : destino}.`;
  }
  message += ' Esta acción no se puede deshacer.';

  return (
    <ConfirmDialog
      isOpen={repuesto !== null}
      title="Eliminar repuesto"
      message={message}
      loading={loading}
      onClose={onClose}
      onConfirm={onConfirm}
    />
  );
};
