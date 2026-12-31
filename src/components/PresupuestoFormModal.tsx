import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormActions, Modal } from './Modal';
import { FormField } from './FormField';
import { MoneyInput } from './MoneyInput';
import { PresupuestoItems } from './PresupuestoItems';
import {
  esquemaDe, itemsParaEnviar, PRESUPUESTO_VACIO, type ModoPresupuesto, type PresupuestoFormData,
} from './presupuestoSchema';
import { SelectorDeModo } from './SelectorDeModo';
import { inputClass, btnGhost, btnPrimary } from './ui';
import { useCrearPresupuestoMutation } from '../api/mutations/presupuestos.mutations';
import { showError } from '../utils/toast';
import { UnsavedChangesGuard } from './UnsavedChangesGuard';
import { EnteroInput } from './CampoFiltrado';
import { registroEntero } from '../utils/entero';

const MODOS = [
  { valor: 'TOTAL', label: 'Precio total' },
  { valor: 'DESGLOSE', label: 'Con desglose' },
] as const;

interface Props {
  isOpen: boolean;
  onClose: () => void;
  reparacionId: number;
  /** The repair already has a pending, non-expired budget that this one would replace. */
  hasPendingBudget?: boolean;
}

export const PresupuestoFormModal = ({ isOpen, onClose, reparacionId, hasPendingBudget = false }: Props) => {
  const crear = useCrearPresupuestoMutation(reparacionId);
  const [modo, setModo] = useState<ModoPresupuesto>('TOTAL');
  const form = useForm<PresupuestoFormData>({ resolver: zodResolver(esquemaDe(modo)), defaultValues: PRESUPUESTO_VACIO });
  const { register, control, handleSubmit, reset, clearErrors, watch, formState: { errors, isDirty } } = form;

  useEffect(() => {
    if (!isOpen) return;
    reset(PRESUPUESTO_VACIO);
    setModo('TOTAL');
  }, [isOpen, reset]);

  const cambiarModo = (siguiente: ModoPresupuesto) => {
    clearErrors();
    setModo(siguiente);
  };

  const onSubmit = async (data: PresupuestoFormData, commitAndClose: () => void) => {
    try {
      await crear.mutateAsync({
        items: itemsParaEnviar(modo, data),
        observaciones: data.observaciones?.trim() || undefined,
        tipo: data.adicional ? 'ADICIONAL' : 'ORIGINAL',
        validezDias: data.validezDias,
      });
    } catch {
      // La mutación muestra el error; el formulario y su guard quedan activos.
      return;
    }
    commitAndClose();
  };

  // Los errores de ítems son fáciles de pasar por alto: avisar también por toast.
  const onInvalid = () => showError('Revisá los campos marcados en rojo.');

  return (
    <UnsavedChangesGuard
      isOpen={isOpen}
      isDirty={isDirty}
      isBusy={crear.isPending}
      onClose={onClose}
    >
      {({ requestClose, commitAndClose, isSuspended }) => (
        <Modal
          isOpen
          onClose={requestClose}
          title="Nuevo presupuesto"
          size="lg"
          preventClose={crear.isPending}
          suspended={isSuspended}
          footer={(
            <FormActions>
              <button type="button" className={btnGhost} onClick={requestClose} disabled={crear.isPending}>
                Cancelar
              </button>
              <button type="submit" form="presupuesto-form" className={btnPrimary} disabled={crear.isPending}>
                {crear.isPending ? 'Enviando…' : 'Crear presupuesto'}
              </button>
            </FormActions>
          )}
        >
          <form
            noValidate
            id="presupuesto-form"
            onSubmit={handleSubmit((data) => onSubmit(data, commitAndClose), onInvalid)}
          >
            <fieldset
              disabled={crear.isPending}
              aria-busy={crear.isPending}
              className="m-0 min-w-0 space-y-4 border-0 p-0"
            >
              <SelectorDeModo opciones={MODOS} valor={modo} onChange={cambiarModo} />

              {modo === 'TOTAL' ? (
                <FormField label="Precio total" error={errors.precioTotal?.message} htmlFor="precioTotal">
                  <Controller
                    control={control}
                    name="precioTotal"
                    render={({ field }) => (
                      <MoneyInput {...field} id="precioTotal" hasError={!!errors.precioTotal} aria-required />
                    )}
                  />
                  <p className="mt-1 text-[12px] text-text-3">El cliente ve solo el total.</p>
                </FormField>
              ) : <PresupuestoItems form={form} />}

              <FormField label="Nota para el cliente (la ve en el link)" error={errors.observaciones?.message} htmlFor="observaciones">
                <textarea id="observaciones" rows={2} maxLength={1000} {...register('observaciones')} className={`${inputClass(!!errors.observaciones)} resize-none`} placeholder="Ej: demora 48hs, garantía 30 días…" />
              </FormField>

              <FormField label="Validez (días)" error={errors.validezDias?.message} htmlFor="validezDias">
                <EnteroInput
                  id="validezDias"
                  digitos={3}
                  minimo={1}
                  maximo={365}
                  {...register('validezDias', registroEntero)}
                  hasError={!!errors.validezDias}
                />
              </FormField>

              <div>
                <label className="flex min-h-11 items-center gap-3 text-[13.5px] font-semibold">
                  <input type="checkbox" {...register('adicional')} aria-describedby="adicional-ayuda" className="h-5 w-5 shrink-0 accent-[var(--primary)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]" />
                  Es un adicional (opcional)
                </label>
                <p id="adicional-ayuda" className="text-[12px] text-text-3">
                  Marcalo si apareció otro arreglo después del primer presupuesto: si lo aprueba, se suma al precio.
                </p>
              </div>

              <div className="space-y-1 text-[12px] text-text-3">
                <p>
                  {watch('adicional')
                    ? 'Al crearlo, la reparación pasa a Esperando adicional.'
                    : 'Al crearlo, la reparación pasa a Presupuestado.'}
                </p>
                {hasPendingBudget && <p>Reemplaza al presupuesto pendiente: el cliente solo podrá responder este.</p>}
              </div>
            </fieldset>
          </form>
        </Modal>
      )}
    </UnsavedChangesGuard>
  );
};
