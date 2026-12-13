import { Controller, type Control, type FieldErrors, type UseFormRegister } from 'react-hook-form';
import { DateInput } from '../../../components/DateInput';
import { FormField } from '../../../components/FormField';
import { MoneyInput } from '../../../components/MoneyInput';
import { Select } from '../../../components/Select';
import { getEstadoMeta, type EstadoMeta } from '../../../config/estados';
import type { ReparacionFormData } from '../schemas';
import type { EstadoReparacion } from '../types';

interface Props {
  register: UseFormRegister<ReparacionFormData>;
  control: Control<ReparacionFormData>;
  errors: FieldErrors<ReparacionFormData>;
  blocking: boolean;
  /** El precio final sólo se edita en una orden existente. */
  editando: boolean;
  estadosDisponibles: EstadoMeta[];
  estadoElegido: EstadoReparacion;
}

/** Estado, fechas y precios: disponibles al elegir un equipo existente y al cargar cliente + equipo nuevos. */
export const ReparacionFormEstadoPrecios = ({
  register,
  control,
  errors,
  blocking,
  editando: editing,
  estadosDisponibles,
  estadoElegido,
}: Props) => (
  <>
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <FormField label="Estado" error={errors.estado?.message} htmlFor="estado">
        {(accessibility) => (
          <>
            <Select
              id="estado"
              {...register('estado')}
              hasError={!!errors.estado}
              aria-invalid={accessibility['aria-invalid']}
              aria-describedby={['estado-ayuda', accessibility['aria-describedby']].filter(Boolean).join(' ')}
            >
              {estadosDisponibles.map((e) => (
                <option key={e.key} value={e.key}>
                  {e.label}
                </option>
              ))}
            </Select>
            <p id="estado-ayuda" className="text-[12.5px] text-text-3">
              {getEstadoMeta(estadoElegido).descripcion}
            </p>
          </>
        )}
      </FormField>
      <FormField label="Fecha de ingreso" error={errors.fechaIngreso?.message} htmlFor="fechaIngreso">
        {(accessibility) => (
          <Controller
            control={control}
            name="fechaIngreso"
            render={({ field }) => (
              <DateInput
                ref={field.ref}
                id="fechaIngreso"
                label="Fecha de ingreso"
                disabled={blocking}
                name={field.name}
                value={field.value ?? ''}
                onChange={field.onChange}
                onBlur={field.onBlur}
                hasError={!!errors.fechaIngreso}
                aria-invalid={accessibility['aria-invalid']}
                aria-describedby={accessibility['aria-describedby']}
              />
            )}
          />
        )}
      </FormField>
    </div>

    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <FormField label="Precio estimado" error={errors.precioEstimado?.message} htmlFor="precioEstimado">
        {(accessibility) => (
          <Controller
            control={control}
            name="precioEstimado"
            render={({ field }) => (
              <MoneyInput
                ref={field.ref}
                id="precioEstimado"
                name={field.name}
                value={field.value as number | ''}
                onChange={field.onChange}
                onBlur={field.onBlur}
                hasError={!!errors.precioEstimado}
                aria-invalid={accessibility['aria-invalid']}
                aria-describedby={accessibility['aria-describedby']}
              />
            )}
          />
        )}
      </FormField>
      {editing && (
        <FormField label="Precio final" error={errors.precioFinal?.message} htmlFor="precioFinal">
          {(accessibility) => (
            <Controller
              control={control}
              name="precioFinal"
              render={({ field }) => (
                <MoneyInput
                  ref={field.ref}
                  id="precioFinal"
                  name={field.name}
                  value={field.value as number | ''}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  hasError={!!errors.precioFinal}
                  aria-invalid={accessibility['aria-invalid']}
                  aria-describedby={accessibility['aria-describedby']}
                />
              )}
            />
          )}
        </FormField>
      )}
    </div>

    <FormField label="Entrega estimada" error={errors.fechaEstimadaEntrega?.message} htmlFor="fechaEstimadaEntrega">
      {(accessibility) => (
        <Controller
          control={control}
          name="fechaEstimadaEntrega"
          render={({ field }) => (
            <DateInput
              ref={field.ref}
              id="fechaEstimadaEntrega"
              label="Entrega estimada"
              disabled={blocking}
              name={field.name}
              value={field.value ?? ''}
              onChange={field.onChange}
              onBlur={field.onBlur}
              hasError={!!errors.fechaEstimadaEntrega}
              aria-invalid={accessibility['aria-invalid']}
              aria-describedby={accessibility['aria-describedby']}
            />
          )}
        />
      )}
    </FormField>
  </>
);
