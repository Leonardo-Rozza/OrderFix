import type { ChangeEvent } from 'react';
import { Controller, useFieldArray, type UseFormReturn } from 'react-hook-form';
import { MoneyInput } from './MoneyInput';
import { Select } from './Select';
import { FILA_VACIA, MAX_ITEMS, type PresupuestoFormData } from './presupuestoSchema';
import { inputClass } from './ui';
import { formatMoney } from '../utils/format';
import { EnteroInput } from './CampoFiltrado';
import { registroEntero } from '../utils/entero';

const etiqueta = 'mb-1 block text-[12px] font-bold text-text-2';

const ErrorDeCampo = ({ id, mensaje }: { id: string; mensaje?: string }) => mensaje
  ? <p id={id} role="alert" className="mt-1 text-[12px] font-semibold text-danger-fg">{mensaje}</p>
  : null;

/** Las líneas de un presupuesto con desglose y sus subtotales. */
export const PresupuestoItems = ({ form }: { form: UseFormReturn<PresupuestoFormData> }) => {
  const { register, control, setValue, clearErrors, watch, formState: { errors } } = form;
  const { fields, append, remove } = useFieldArray({ control, name: 'items' });
  const items = watch('items');

  const subtotal = (tipo: 'MANO_DE_OBRA' | 'REPUESTO') => (items ?? []).reduce((total, it) => {
    const importe = Number(it?.cantidad) * Number(it?.precioUnitario);
    return it?.tipoItem === tipo && Number.isFinite(importe) ? total + importe : total;
  }, 0);
  const manoDeObra = subtotal('MANO_DE_OBRA');
  const repuestos = subtotal('REPUESTO');

  const cambiarTipo = (index: number, event: ChangeEvent<HTMLSelectElement>) => {
    if (event.target.value !== 'MANO_DE_OBRA') return;
    setValue(`items.${index}.calidad`, '', { shouldDirty: true });
    clearErrors(`items.${index}.descripcion`);
  };

  const errorGeneral = errors.items?.message ?? errors.items?.root?.message;

  return (
    <>
      <div className="space-y-2.5">
        {fields.map((field, i) => {
          const esRepuesto = items?.[i]?.tipoItem === 'REPUESTO';
          const error = errors.items?.[i];
          return (
            <div key={field.id} className="space-y-2.5 rounded-xl border border-border bg-surface-2 p-2.5">
              <div className="flex items-start gap-2">
                <div className={`grid min-w-0 flex-1 grid-cols-1 gap-2 ${esRepuesto ? 'sm:grid-cols-2' : ''}`}>
                  <Select
                    aria-label="Tipo de ítem"
                    {...register(`items.${i}.tipoItem`, { onChange: (event) => cambiarTipo(i, event) })}
                  >
                    <option value="MANO_DE_OBRA">Mano de obra</option>
                    <option value="REPUESTO">Repuesto</option>
                  </Select>
                  {esRepuesto && (
                    <Select aria-label="Calidad del repuesto" {...register(`items.${i}.calidad`)}>
                      <option value="">Calidad (opcional)</option>
                      <option value="ORIGINAL">Original</option>
                      <option value="ALTERNATIVO">Alternativo</option>
                      <option value="USADO_REACONDICIONADO">Usado reacondicionado</option>
                    </Select>
                  )}
                </div>
                {fields.length > 1 && (
                  <button
                    type="button"
                    onClick={() => remove(i)}
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-text-3 transition hover:bg-danger-soft hover:text-danger-fg focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]"
                    aria-label="Quitar ítem"
                    title="Quitar ítem"
                  >
                    <svg viewBox="0 0 24 24" width={17} height={17} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                      <path d="M18 6 6 18M6 6l12 12" />
                    </svg>
                  </button>
                )}
              </div>
              <div className="grid min-w-0 grid-cols-1 gap-2.5 sm:grid-cols-[minmax(0,1fr)_104px_144px] sm:items-start sm:gap-2">
                <div className="min-w-0">
                  <label htmlFor={`item-${i}-descripcion`} className={etiqueta}>{esRepuesto ? 'Detalle' : 'Detalle (opcional)'}</label>
                  <input
                    id={`item-${i}-descripcion`}
                    maxLength={255}
                    {...register(`items.${i}.descripcion`)}
                    className={inputClass(!!error?.descripcion)}
                    aria-invalid={!!error?.descripcion}
                    aria-describedby={error?.descripcion ? `item-${i}-descripcion-error` : undefined}
                    aria-required={esRepuesto}
                    placeholder={esRepuesto ? 'Ej: Pantalla' : 'Mano de obra'}
                  />
                  <ErrorDeCampo id={`item-${i}-descripcion-error`} mensaje={error?.descripcion?.message} />
                </div>
                <div className="grid min-w-0 grid-cols-1 items-start gap-2 min-[380px]:grid-cols-2 sm:contents">
                  <div className="min-w-0">
                    <label htmlFor={`item-${i}-cantidad`} className={etiqueta}>Cantidad</label>
                    <EnteroInput
                      id={`item-${i}-cantidad`}
                      digitos={4}
                      minimo={1}
                      {...register(`items.${i}.cantidad`, registroEntero)}
                      hasError={!!error?.cantidad}
                      aria-invalid={!!error?.cantidad}
                      aria-describedby={error?.cantidad ? `item-${i}-cantidad-error` : undefined}
                      aria-required="true"
                    />
                    <ErrorDeCampo id={`item-${i}-cantidad-error`} mensaje={error?.cantidad?.message} />
                  </div>
                  <div className="min-w-0">
                    <label htmlFor={`item-${i}-precio`} className={etiqueta}>Precio unitario</label>
                    <Controller
                      control={control}
                      name={`items.${i}.precioUnitario`}
                      render={({ field: precio }) => (
                        <MoneyInput
                          {...precio}
                          id={`item-${i}-precio`}
                          hasError={!!error?.precioUnitario}
                          aria-invalid={!!error?.precioUnitario}
                          aria-describedby={error?.precioUnitario ? `item-${i}-precio-error` : undefined}
                          aria-required
                        />
                      )}
                    />
                    <ErrorDeCampo id={`item-${i}-precio-error`} mensaje={error?.precioUnitario?.message} />
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {errorGeneral && <p role="alert" className="text-[12.5px] text-danger-fg">{errorGeneral}</p>}

        <button
          type="button"
          onClick={() => append(FILA_VACIA)}
          disabled={fields.length >= MAX_ITEMS}
          className="inline-flex min-h-11 touch-manipulation items-center gap-1.5 rounded-md px-2 text-[13px] font-bold text-primary hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] sm:min-h-0 sm:px-0 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <svg viewBox="0 0 24 24" width={15} height={15} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
          Agregar ítem
        </button>
        {fields.length >= MAX_ITEMS && <p className="text-[12.5px] text-text-3">Máximo 50 ítems por presupuesto.</p>}
      </div>

      <div className="space-y-1.5 rounded-xl bg-surface-2 px-4 py-3">
        <div className="flex items-center justify-between text-[13px] text-text-2">
          <span>Mano de obra</span>
          <span className="font-mono font-semibold">{formatMoney(manoDeObra)}</span>
        </div>
        <div className="flex items-center justify-between text-[13px] text-text-2">
          <span>Repuestos</span>
          <span className="font-mono font-semibold">{formatMoney(repuestos)}</span>
        </div>
        <div className="flex items-center justify-between border-t border-border pt-2">
          <span className="text-[14px] font-extrabold">Total</span>
          <span className="font-mono text-[18px] font-extrabold text-primary">{formatMoney(manoDeObra + repuestos)}</span>
        </div>
      </div>
    </>
  );
};
