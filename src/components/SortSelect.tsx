import { Select } from './Select';

interface Props {
  value: string | undefined;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}

/** Selector de ordenamiento (sort=campo,dir) reutilizable en los listados. */
export const SortSelect = ({ value, onChange, options }: Props) => (
  <label className="flex min-h-11 items-center gap-2 text-[12.5px] text-text-3">
    <span className="hidden sm:inline">Ordenar</span>
    <Select
      aria-label="Ordenar"
      value={value ?? options[0]?.value}
      onChange={(e) => onChange(e.target.value)}
      className="h-11 cursor-pointer rounded-md border border-border-strong bg-surface px-3 py-2 text-base font-semibold text-text outline-none transition focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] sm:text-[14px]"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </Select>
  </label>
);
