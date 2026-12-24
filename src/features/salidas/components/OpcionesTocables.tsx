import { useId, type Ref } from 'react';

interface Props<K extends string> {
  titulo: string;
  opciones: readonly { key: K; label: string }[];
  field: { name: string; value: K | undefined; onChange: (valor: K) => void; onBlur: () => void; ref: Ref<HTMLInputElement> };
  error?: string;
}

/** Elegir una de pocas con un toque: son radios, así que también se recorren con las flechas. */
export const OpcionesTocables = <K extends string>({ titulo, opciones, field, error }: Props<K>) => {
  const errorId = useId();
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0" aria-describedby={error ? errorId : undefined}>
      <legend className="mb-1.5 text-[13px] font-bold text-text">{titulo}<span className="ml-1 text-danger" aria-hidden="true">*</span></legend>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {opciones.map(({ key, label }, i) => (
          <label key={key} className="min-w-0 cursor-pointer">
            <input
              type="radio"
              name={field.name}
              ref={i === 0 ? field.ref : undefined}
              checked={field.value === key}
              onChange={() => field.onChange(key)}
              onBlur={field.onBlur}
              className="peer sr-only"
            />
            <span className={`flex h-full min-h-11 items-center justify-center rounded-md border bg-surface px-2 py-1.5 text-center text-[13.5px] font-bold leading-tight text-text-2 transition peer-checked:border-primary peer-checked:bg-primary-soft peer-checked:text-primary-soft-fg peer-focus-visible:ring-[3px] peer-focus-visible:ring-[var(--ring)] ${error ? 'border-danger' : 'border-border-strong'}`}>{label}</span>
          </label>
        ))}
      </div>
      {error && <p id={errorId} role="alert" className="mt-1.5 text-[12.5px] text-danger-fg">{error}</p>}
    </fieldset>
  );
};
