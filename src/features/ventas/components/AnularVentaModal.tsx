import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { getApiErrorBody } from '../../../api/errors';
import { FormField } from '../../../components/FormField';
import { FormActions, Modal } from '../../../components/Modal';
import { UnsavedChangesGuard } from '../../../components/UnsavedChangesGuard';
import { btnDanger, btnGhost, inputClass } from '../../../components/ui';
import { formatMoney } from '../../../utils/format';
import { getErrorMessage, showError, showSuccess } from '../../../utils/toast';
import { useAnularVentaMutation } from '../api/ventas.mutations';
import { MOTIVO_MAX } from '../calculos';
import { anulacionSchema, type AnulacionForm } from '../schemas';
import type { Venta } from '../types';

const OPCIONES = [
  { valor: true, titulo: 'Volvieron', detalle: 'Se suman de nuevo al stock.' },
  { valor: false, titulo: 'No volvieron', detalle: 'El stock queda como está. Por ejemplo, si vino fallado.' },
];

/** Anula una venta: queda en la lista con el motivo y su cobro deja de contar. */
export const AnularVentaModal = ({ venta, onClose, onAnulada }: { venta: Venta; onClose: () => void; onAnulada: () => void }) => {
  const anular = useAnularVentaMutation();
  const tocaStock = venta.items.some(({ articuloId }) => articuloId !== null);
  const { register, control, handleSubmit, formState: { errors, isDirty } } = useForm<AnulacionForm>({
    resolver: zodResolver(anulacionSchema), defaultValues: { motivo: '', devolverStock: true },
  });

  const enviar = async (datos: AnulacionForm) => {
    try {
      await anular.mutateAsync({ id: venta.id, ...datos });
      showSuccess(`Venta N.º ${venta.numero} anulada`);
    } catch (error) {
      const { code } = getApiErrorBody(error) ?? {};
      // Un 403 ya lo avisa el cliente de la API.
      if (code !== 'VENTA_ANULAR_SOLO_ADMIN') showError(getErrorMessage(error, 'No se pudo anular la venta. Probá de nuevo.'));
      // Ya anulada: otra persona se adelantó y la lista se vuelve a leer.
      if (code !== 'VENTA_YA_ANULADA') return;
    }
    onAnulada();
  };

  return (
    <UnsavedChangesGuard isOpen isDirty={isDirty} isBusy={anular.isPending} onClose={onClose}>
      {({ requestClose, isSuspended }) => (
        <Modal
          isOpen
          onClose={requestClose}
          title={`Anular Venta N.º ${venta.numero}`}
          size="sm"
          preventClose={anular.isPending}
          suspended={isSuspended}
          footer={(
            <FormActions>
              <button type="button" className={btnGhost} onClick={requestClose} disabled={anular.isPending}>Cancelar</button>
              <button type="submit" form="venta-anulacion-form" className={btnDanger} disabled={anular.isPending}>{anular.isPending ? 'Anulando…' : 'Anular venta'}</button>
            </FormActions>
          )}
        >
          <form id="venta-anulacion-form" noValidate aria-busy={anular.isPending} onSubmit={handleSubmit(enviar)}>
            <fieldset disabled={anular.isPending} className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0">
              <p className="rounded-lg bg-surface-2 px-3 py-2.5 text-[13px] text-text-2">
                Los {formatMoney(venta.total)} dejan de contar en Cobros. La venta queda en la lista como anulada. Si hay que devolver el pago, eso lo hacés vos.
              </p>
              <FormField label="Motivo" required error={errors.motivo?.message} htmlFor="venta-motivo">
                <textarea id="venta-motivo" rows={2} maxLength={MOTIVO_MAX} {...register('motivo')} className={`${inputClass(!!errors.motivo)} resize-none`} placeholder="Ej: se arrepintió" />
              </FormField>
              {tocaStock && (
                <Controller
                  control={control}
                  name="devolverStock"
                  render={({ field }) => (
                    <fieldset className="m-0 min-w-0 border-0 p-0">
                      <legend className="mb-1.5 text-[13px] font-bold text-text">¿Los artículos volvieron?</legend>
                      <div className="space-y-2">
                        {OPCIONES.map(({ valor, titulo, detalle }) => (
                          <label key={titulo} className="flex min-h-11 cursor-pointer items-start gap-3 rounded-md border border-border-strong px-3 py-2.5 has-checked:border-primary has-checked:bg-primary-soft">
                            <input type="radio" name={field.name} checked={field.value === valor} onChange={() => field.onChange(valor)} className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--primary)]" />
                            <span className="min-w-0 text-[13px]">
                              <span className="block font-bold text-text">{titulo}</span>
                              <span className="block text-text-2">{detalle}</span>
                            </span>
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  )}
                />
              )}
            </fieldset>
          </form>
        </Modal>
      )}
    </UnsavedChangesGuard>
  );
};
