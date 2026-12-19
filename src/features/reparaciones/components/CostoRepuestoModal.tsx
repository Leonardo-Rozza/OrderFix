import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { getCamposInvalidos } from '../../../api/errors';
import { useCostoRepuestoMutation } from '../../../api/mutations/repuestos.mutations';
import { FormField } from '../../../components/FormField';
import { FormActions, Modal } from '../../../components/Modal';
import { MoneyInput } from '../../../components/MoneyInput';
import { UnsavedChangesGuard } from '../../../components/UnsavedChangesGuard';
import { btnGhost, btnPrimary } from '../../../components/ui';
import { costoRepuestoSchema, type CostoRepuestoFormData } from '../schemas';
import type { RepuestoParaCosto } from '../types';

interface Props {
  /** El repuesto al que se le carga el costo; null = cerrado. */
  repuesto: RepuestoParaCosto | null;
  onClose: () => void;
}

/** Carga el costo de un repuesto. Anda también en reparaciones cerradas: no toca total, cobros ni stock. */
export const CostoRepuestoModal = ({ repuesto, onClose }: Props) => (
  repuesto ? <Contenido key={repuesto.id} repuesto={repuesto} onClose={onClose} /> : null
);

const Contenido = ({ repuesto, onClose }: { repuesto: RepuestoParaCosto; onClose: () => void }) => {
  const mutation = useCostoRepuestoMutation();
  const saving = mutation.isPending;
  const corrige = repuesto.costoActual !== undefined;
  const sugerido = corrige ? null : repuesto.costoSugerido;
  const {
    handleSubmit,
    setError,
    control,
    formState: { errors, isDirty },
  } = useForm<CostoRepuestoFormData>({
    resolver: zodResolver(costoRepuestoSchema),
    defaultValues: { costo: repuesto.costoActual ?? sugerido ?? '' },
  });

  const onSubmit = async ({ costo }: CostoRepuestoFormData, commitAndClose: () => void) => {
    if (typeof costo !== 'number') return;
    try {
      await mutation.mutateAsync({ id: repuesto.id, costo });
    } catch (error) {
      // La mutación ya avisó; si el servidor marcó el campo, se ve ahí y el diálogo queda abierto con lo escrito.
      const campos = getCamposInvalidos(error);
      if (campos.costo) setError('costo', { message: campos.costo });
      return;
    }
    commitAndClose();
  };

  return (
    <UnsavedChangesGuard isOpen isDirty={isDirty} isBusy={saving} onClose={onClose}>
      {({ requestClose, commitAndClose, isSuspended }) => (
        <Modal
          isOpen
          onClose={requestClose}
          title={corrige ? 'Cambiar costo' : 'Cargar costo'}
          size="sm"
          preventClose={saving}
          suspended={isSuspended}
          footer={(
            <FormActions>
              <button type="button" className={btnGhost} onClick={requestClose} disabled={saving}>
                Cancelar
              </button>
              <button type="submit" form="costo-repuesto-form" className={btnPrimary} disabled={saving}>
                {saving ? 'Guardando…' : 'Guardar costo'}
              </button>
            </FormActions>
          )}
        >
          <form
            id="costo-repuesto-form"
            onSubmit={handleSubmit((data) => onSubmit(data, commitAndClose))}
            aria-busy={saving}
            className="space-y-4"
          >
            <div className="rounded-lg bg-surface-2 px-3 py-2.5 text-[13px] text-text-2">
              <div className="break-words font-semibold text-text">{repuesto.nombre}</div>
              Cantidad: {repuesto.cantidad}
            </div>
            <fieldset disabled={saving} className="m-0 min-w-0 space-y-1.5 border-0 p-0">
              <FormField label="Costo por unidad" error={errors.costo?.message} htmlFor="costo-repuesto">
                {(accessibility) => (
                  <>
                    <Controller
                      control={control}
                      name="costo"
                      render={({ field }) => (
                        <MoneyInput
                          ref={field.ref}
                          id="costo-repuesto"
                          name={field.name}
                          cents
                          value={field.value}
                          onChange={field.onChange}
                          onBlur={field.onBlur}
                          hasError={!!errors.costo}
                          aria-invalid={accessibility['aria-invalid']}
                          aria-describedby={[sugerido !== null ? 'costo-repuesto-ayuda' : '', accessibility['aria-describedby']].filter(Boolean).join(' ') || undefined}
                        />
                      )}
                    />
                    {sugerido !== null && (
                      <p id="costo-repuesto-ayuda" className="text-[12.5px] text-text-3">
                        Es el costo actual del artículo en el inventario. Cambialo si en su momento pagaste otro precio.
                      </p>
                    )}
                  </>
                )}
              </FormField>
            </fieldset>
          </form>
        </Modal>
      )}
    </UnsavedChangesGuard>
  );
};
