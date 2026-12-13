import { useState } from 'react';
import type { Repuesto } from '../../../types';

/** Estado de los diálogos de repuestos del detalle: formulario (alta o edición) y confirmación de baja. */
export const useRepuestoDialogs = () => {
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Repuesto | null>(null);
  const [toDelete, setToDelete] = useState<Repuesto | null>(null);

  return {
    formOpen,
    editing,
    toDelete,
    openNew: () => {
      setEditing(null);
      setFormOpen(true);
    },
    openEdit: (repuesto: Repuesto) => {
      setEditing(repuesto);
      setFormOpen(true);
    },
    closeForm: () => setFormOpen(false),
    askDelete: setToDelete,
    closeDelete: () => setToDelete(null),
  };
};
