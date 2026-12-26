interface Props<T extends string> {
  opciones: readonly { valor: T; label: string }[];
  valor: T;
  onChange: (valor: T) => void;
  disabled?: boolean;
}

/** Elegir una de pocas formas de cargar lo mismo, con todas a la vista. */
export const SelectorDeModo = <T extends string>({ opciones, valor, onChange, disabled = false }: Props<T>) => (
  <div className="flex rounded-lg bg-surface-3 p-1">
    {opciones.map((opcion) => (
      <button
        key={opcion.valor}
        type="button"
        disabled={disabled}
        onClick={() => onChange(opcion.valor)}
        aria-pressed={valor === opcion.valor}
        className={`min-h-11 flex-1 touch-manipulation rounded-md px-3 py-2 text-[13px] font-bold transition focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-0 ${
          valor === opcion.valor ? 'bg-surface text-text shadow-sm' : 'text-text-2'
        }`}
      >
        {opcion.label}
      </button>
    ))}
  </div>
);
