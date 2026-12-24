import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { getApiErrorBody } from '../../../api/errors';
import { FormField } from '../../../components/FormField';
import { FormActions, Modal } from '../../../components/Modal';
import { UnsavedChangesGuard } from '../../../components/UnsavedChangesGuard';
import { btnDanger, btnGhost, inputClass } from '../../../components/ui';
import { formatMoney } from '../../../utils/format';
import { getErrorMessage, showError, showSuccess } from '../../../utils/toast';
import { useAnularSalidaMutation } from '../api/salidas.mutations';
import { anulacionSchema, MOTIVO_MAX, type AnulacionForm } from '../schemas';
import type { Salida } from '../types';

/** Anula una salida: queda en la lista con el motivo y deja de sumar. */
export const AnularSalidaModal = ({ salida, onClose, onAnulada }: { salida: Salida; onClose: () => void; onAnulada: () => void }) => {
  const anular = useAnularSalidaMutation();
  const { register, handleSubmit, formState: { errors, isDirty } } = useForm<AnulacionForm>({
    resolver: zodResolver(anulacionSchema), defaultValues: { motivo: '' },
  });

  const enviar = async ({ motivo }: AnulacionForm) => {
    try {
      await anular.mutateAsync({ id: salida.id, motivo });
      showSuccess(`Salida de ${formatMoney(salida.monto)} anulada`);
    } catch (error) {
      const { code } = getApiErrorBody(error) ?? {};
      // Un 403 ya lo avisa el cliente de la API.
      if (code !== 'SALIDA_ANULAR_SOLO_ADMIN') showError(getErrorMessage(error, 'No se pudo anular la salida. Probá de nuevo.'));
      // Ya anulada: otra persona se adelantó y la lista se vuelve a leer.
      if (code !== 'SALIDA_YA_ANULADA') return;
    }
    onAnulada();
  };

  return (
    <UnsavedChangesGuard isOpen isDirty={isDirty} isBusy={anular.isPending} onClose={onClose}>
      {({ requestClose, isSuspended }) => (
        <Modal
          isOpen
          onClose={requestClose}
          title="Anular salida"
          size="sm"
          preventClose={anular.isPending}
          suspended={isSuspended}
          footer={(
            <FormActions>
              <button type="button" className={btnGhost} onClick={requestClose} disabled={anular.isPending}>Cancelar</button>
              <button type="submit" form="salida-anulacion-form" className={btnDanger} disabled={anular.isPending}>{anular.isPending ? 'Anulando…' : 'Anular salida'}</button>
            </FormActions>
          )}
        >
          <form id="salida-anulacion-form" noValidate aria-busy={anular.isPending} onSubmit={handleSubmit(enviar)}>
            <fieldset disabled={anular.isPending} className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0">
              <p className="rounded-lg bg-surface-2 px-3 py-2.5 text-[13px] text-text-2">
                Los {formatMoney(salida.monto)} dejan de sumar. La salida queda en la lista como anulada. Si estaba mal cargada, después registrala de nuevo.
              </p>
              <FormField label="Motivo" required error={errors.motivo?.message} htmlFor="salida-motivo">
                <textarea id="salida-motivo" rows={2} maxLength={MOTIVO_MAX} {...register('motivo')} className={`${inputClass(!!errors.motivo)} resize-none`} placeholder="Ej: la cargué dos veces" />
              </FormField>
            </fieldset>
          </form>
        </Modal>
      )}
    </UnsavedChangesGuard>
  );
};
