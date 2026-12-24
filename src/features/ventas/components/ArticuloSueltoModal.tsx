import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { FormField } from '../../../components/FormField';
import { FormActions, Modal } from '../../../components/Modal';
import { MoneyInput } from '../../../components/MoneyInput';
import { UnsavedChangesGuard } from '../../../components/UnsavedChangesGuard';
import { btnGhost, btnPrimary, inputClass } from '../../../components/ui';
import { NOMBRE_MAX } from '../calculos';
import { articuloSueltoSchema, type ArticuloSueltoForm } from '../schemas';

interface Props {
  onClose: () => void;
  onAgregar: (nombre: string, precio: number) => void;
}

/** Algo que no está en el inventario: se vende con su nombre y su precio, sin tocar el stock. */
export const ArticuloSueltoModal = ({ onClose, onAgregar }: Props) => {
  const { register, control, handleSubmit, formState: { errors, isDirty } } = useForm<ArticuloSueltoForm>({
    resolver: zodResolver(articuloSueltoSchema), defaultValues: { nombre: '' },
  });
  return (
    <UnsavedChangesGuard isOpen isDirty={isDirty} isBusy={false} onClose={onClose}>
      {({ requestClose, commitAndClose, isSuspended }) => (
        <Modal
          isOpen
          onClose={requestClose}
          title="Artículo suelto"
          size="sm"
          suspended={isSuspended}
          footer={(
            <FormActions>
              <button type="button" className={btnGhost} onClick={requestClose}>Cancelar</button>
              <button type="submit" form="articulo-suelto-form" className={btnPrimary}>Agregar a la cuenta</button>
            </FormActions>
          )}
        >
          <form
            id="articulo-suelto-form"
            noValidate
            className="space-y-4"
            onSubmit={handleSubmit(({ nombre, precio }) => {
              onAgregar(nombre, precio);
              commitAndClose();
            })}
          >
            <p className="text-[13px] leading-relaxed text-text-2">Para algo que no tenés cargado en el inventario. No descuenta stock.</p>
            <FormField label="Qué es" required error={errors.nombre?.message} htmlFor="suelto-nombre">
              <input id="suelto-nombre" type="text" autoComplete="off" maxLength={NOMBRE_MAX} {...register('nombre')} className={inputClass(!!errors.nombre)} placeholder="Ej: funda usada" />
            </FormField>
            <FormField label="Precio" required error={errors.precio?.message} htmlFor="suelto-precio">
              {(accesibilidad) => (
                <Controller
                  control={control}
                  name="precio"
                  render={({ field }) => (
                    <MoneyInput
                      ref={field.ref} id="suelto-precio" name={field.name} value={field.value} cents
                      onChange={field.onChange} onBlur={field.onBlur} hasError={!!errors.precio}
                      aria-describedby={accesibilidad['aria-describedby']} aria-required
                    />
                  )}
                />
              )}
            </FormField>
          </form>
        </Modal>
      )}
    </UnsavedChangesGuard>
  );
};
