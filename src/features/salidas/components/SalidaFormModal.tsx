import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { getApiErrorBody } from '../../../api/errors';
import { DateInput } from '../../../components/DateInput';
import { FormField } from '../../../components/FormField';
import { FormActions, Modal } from '../../../components/Modal';
import { MoneyInput } from '../../../components/MoneyInput';
import { UnsavedChangesGuard } from '../../../components/UnsavedChangesGuard';
import { btnGhost, btnPrimary, inputClass } from '../../../components/ui';
import { METODOS } from '../../../config/cobros';
import { formatDate, formatMoney } from '../../../utils/format';
import { getErrorMessage, showSuccess } from '../../../utils/toast';
import { useRegistrarSalidaMutation } from '../api/salidas.mutations';
import { CATEGORIAS } from '../categorias';
import { DETALLE_MAX, primerDiaPermitido, salidaSchema, type SalidaForm } from '../schemas';
import { OpcionesTocables } from './OpcionesTocables';

interface Props {
  isAdmin: boolean;
  hoy: string;
  onClose: () => void;
}

/** Ni la categoría ni el medio vienen elegidos: uno puesto de antemano queda mal sin que nadie lo note. */
export const SalidaFormModal = ({ isAdmin, hoy, onClose }: Props) => {
  const registrar = useRegistrarSalidaMutation();
  // La misma en cada reintento de este formulario: si la primera entró, no se repite.
  const [operacionId] = useState(() => crypto.randomUUID());
  const [fallo, setFallo] = useState<string | null>(null);
  const { register, control, handleSubmit, formState: { errors, isDirty } } = useForm<SalidaForm>({
    resolver: zodResolver(salidaSchema(hoy)), defaultValues: { detalle: '', fecha: hoy },
  });
  const categoria = useWatch({ control, name: 'categoria' });

  const enviar = async ({ detalle, fecha, ...datos }: SalidaForm) => {
    setFallo(null);
    try {
      await registrar.mutateAsync({ operacionId, ...datos, ...(detalle ? { detalle } : {}), ...(isAdmin ? { fecha } : {}) });
      showSuccess(`Salida de ${formatMoney(datos.monto)} registrada${fecha === hoy ? '' : ` el ${formatDate(fecha)}`}`);
      onClose();
    } catch (error) {
      setFallo(getApiErrorBody(error)?.code
        ? getErrorMessage(error, 'No se pudo registrar. Probá de nuevo.')
        : 'No pudimos confirmar si se registró. Tocá Registrar de nuevo: si ya había entrado, no se repite.');
    }
  };

  return (
    <UnsavedChangesGuard isOpen isDirty={isDirty} isBusy={registrar.isPending} onClose={onClose}>
      {({ requestClose, isSuspended }) => (
        <Modal
          isOpen
          onClose={requestClose}
          title="Registrar salida"
          size="md"
          preventClose={registrar.isPending}
          suspended={isSuspended}
          footer={(
            <FormActions>
              <button type="button" className={btnGhost} onClick={requestClose} disabled={registrar.isPending}>Cancelar</button>
              <button type="submit" form="salida-form" className={btnPrimary} disabled={registrar.isPending}>{registrar.isPending ? 'Registrando…' : 'Registrar'}</button>
            </FormActions>
          )}
        >
          <form id="salida-form" noValidate aria-busy={registrar.isPending} onSubmit={handleSubmit(enviar)}>
            <fieldset disabled={registrar.isPending} className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0">
              <FormField label="¿Cuánto salió?" required error={errors.monto?.message} htmlFor="salida-monto">
                {(accessibility) => (
                  <Controller
                    control={control}
                    name="monto"
                    render={({ field }) => (
                      <MoneyInput
                        id="salida-monto"
                        cents
                        ref={field.ref}
                        name={field.name}
                        value={field.value}
                        // Vacío no es cero: el esquema pide el monto.
                        onChange={(valor) => field.onChange(valor === '' ? undefined : valor)}
                        onBlur={field.onBlur}
                        hasError={!!errors.monto}
                        aria-required
                        aria-describedby={accessibility['aria-describedby']}
                      />
                    )}
                  />
                )}
              </FormField>
              <div className="space-y-2">
                <Controller
                  control={control}
                  name="categoria"
                  render={({ field }) => (
                    <OpcionesTocables
                      titulo="¿En qué se fue?"
                      field={field}
                      opciones={CATEGORIAS.filter(({ soloTitular }) => isAdmin || !soloTitular)}
                      error={errors.categoria?.message}
                    />
                  )}
                />
                {!isAdmin && <p className="text-[12.5px] text-text-3">Los sueldos y los retiros los registra el titular del taller.</p>}
                {categoria === 'MERCADERIA' && (
                  <p role="status" className="rounded-lg bg-surface-2 px-3 py-2 text-[12.5px] text-text-2">Esto no suma stock: lo que compraste se carga en Inventario.</p>
                )}
              </div>
              <Controller
                control={control}
                name="metodo"
                render={({ field }) => <OpcionesTocables titulo="¿Cómo se pagó?" field={field} opciones={METODOS} error={errors.metodo?.message} />}
              />
              <FormField label={categoria === 'OTRO' ? 'Detalle' : 'Detalle (opcional)'} required={categoria === 'OTRO'} error={errors.detalle?.message} htmlFor="salida-detalle">
                <input id="salida-detalle" type="text" autoComplete="off" maxLength={DETALLE_MAX} {...register('detalle')} className={inputClass(!!errors.detalle)} placeholder="Ej: módulos A32, factura de luz" />
              </FormField>
              {isAdmin && (
                <FormField label="Fecha" required error={errors.fecha?.message} htmlFor="salida-fecha">
                  {(accessibility) => (
                    <Controller
                      control={control}
                      name="fecha"
                      render={({ field }) => (
                        <DateInput
                          id="salida-fecha"
                          label="Fecha"
                          ref={field.ref}
                          name={field.name}
                          value={field.value}
                          onChange={field.onChange}
                          onBlur={field.onBlur}
                          min={primerDiaPermitido(hoy)}
                          max={hoy}
                          hasError={!!errors.fecha}
                          aria-describedby={accessibility['aria-describedby']}
                        />
                      )}
                    />
                  )}
                </FormField>
              )}
              {fallo && <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2.5 text-[13px] font-semibold text-danger-fg">{fallo}</p>}
            </fieldset>
          </form>
        </Modal>
      )}
    </UnsavedChangesGuard>
  );
};
