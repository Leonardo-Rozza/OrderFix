import { Controller, type Control, type FieldErrors } from 'react-hook-form';
import { AsyncCombobox, type AsyncComboboxOption } from '../../../components/AsyncCombobox';
import { FormField } from '../../../components/FormField';
import { equiposOptionsSource, type TipoEquipo } from '../../equipos';
import type { ReparacionFormData } from '../schemas';

interface Props {
  control: Control<ReparacionFormData>;
  errors: FieldErrors<ReparacionFormData>;
  /** Sólo se consulta la lista al elegir un equipo en una orden nueva. */
  enabled: boolean;
  /** Equipo de la orden que se edita, para mostrarlo sin consultar la lista. */
  selectedOption: AsyncComboboxOption<number, { tipo: TipoEquipo }> | undefined;
  disabled: boolean;
  onTipoChange: (tipo: TipoEquipo) => void;
}

/** Selector del equipo existente al que se asocia la orden. */
export const ReparacionFormEquipoExistente = ({
  control,
  errors,
  enabled,
  selectedOption,
  disabled,
  onTipoChange,
}: Props) => (
  <FormField label="Equipo" required error={errors.equipoId?.message} htmlFor="equipoId">
    {(accessibility) => (
      <Controller
        control={control}
        name="equipoId"
        render={({ field }) => (
          <AsyncCombobox
            ref={field.ref}
            id="equipoId"
            name={field.name}
            source={equiposOptionsSource}
            enabled={enabled}
            value={field.value}
            selectedOption={selectedOption}
            onChange={(value, option) => {
              field.onChange(value);
              onTipoChange(option?.meta?.tipo ?? 'OTRO');
            }}
            onBlur={field.onBlur}
            hasError={!!errors.equipoId}
            aria-invalid={accessibility['aria-invalid']}
            aria-describedby={accessibility['aria-describedby']}
            aria-required={accessibility['aria-required']}
            disabled={disabled}
            placeholder="Seleccioná un equipo"
            searchPlaceholder="Buscar por equipo, cliente o serie / IMEI…"
            searchAriaLabel="Buscar equipo"
            entityName="equipo"
            entityNamePlural="equipos"
            errorMessage="No pudimos cargar los equipos."
          />
        )}
      />
    )}
  </FormField>
);
