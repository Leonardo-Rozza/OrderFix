import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import { FormField } from '../../../components/FormField';
import { MoneyInput } from '../../../components/MoneyInput';

interface Props<T extends FieldValues> {
  control: Control<T>;
  name: FieldPath<T>;
  id: string;
  label: string;
  error?: string;
}

/** Un importe con centavos. Vacío llega como `undefined`, para no confundirlo con cero. */
export const MontoField = <T extends FieldValues>({ control, name, id, label, error }: Props<T>) => (
  <FormField label={label} required error={error} htmlFor={id}>
    {(accessibility) => (
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <MoneyInput
            id={id}
            cents
            ref={field.ref}
            name={field.name}
            value={field.value}
            onChange={(valor) => field.onChange(valor === '' ? undefined : valor)}
            onBlur={field.onBlur}
            hasError={!!error}
            aria-required
            aria-describedby={accessibility['aria-describedby']}
          />
        )}
      />
    )}
  </FormField>
);
