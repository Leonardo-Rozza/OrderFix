import { useEffect, useState, type Ref } from 'react';
import { suggestionId, type Sugerencia } from '../utils/sugerencias';

interface Props {
  id: string;
  label: string;
  options: readonly Sugerencia[];
  /** Posición resaltada con el teclado o el mouse; -1 si ninguna. */
  active: number;
  value: string;
  onActive: (index: number) => void;
  onPick: (sugerencia: Sugerencia) => void;
  listRef?: Ref<HTMLUListElement>;
  className?: string;
  optionClassName?: string;
}

/** Más filas de las que entran en pantalla: dibujar cientos de una vez traba un celular modesto. */
const TANDA = 60;
const PAUSA_MS = 100;

/** Cuántas filas dibujar: las primeras enseguida y el resto en tandas. Al cambiar la lista vuelve a empezar. */
const useTandas = (options: readonly Sugerencia[], necesaria: number) => {
  const [avance, setAvance] = useState({ options, hasta: TANDA });
  const hasta = Math.max(avance.options === options ? avance.hasta : TANDA, necesaria + TANDA / 2);

  useEffect(() => {
    if (hasta >= options.length) return undefined;
    const timer = window.setTimeout(() => setAvance({ options, hasta: hasta + TANDA }), PAUSA_MS);
    return () => window.clearTimeout(timer);
  }, [hasta, options]);

  return hasta;
};

export const SuggestionList = ({
  id, label, options, active, value, onActive, onPick, listRef, className = '', optionClassName = '',
}: Props) => {
  const elegida = options.findIndex((option) => option.label === value);
  const hasta = useTandas(options, Math.max(active, elegida));

  return (
    <ul ref={listRef} id={id} role="listbox" aria-label={label} tabIndex={-1} className={`outline-none empty:hidden ${className}`}>
      {options.slice(0, hasta).map((option, index) => {
        const selected = option.label === value;
        return (
          <li
            key={option.label}
            id={suggestionId(id, index)}
            role="option"
            aria-selected={selected}
            aria-setsize={options.length}
            aria-posinset={index + 1}
            onMouseEnter={() => onActive(index)}
            onClick={() => onPick(option)}
            className={`flex cursor-pointer items-center gap-3 ${optionClassName} ${index === active ? 'bg-primary-soft' : ''} ${
              selected ? 'font-bold text-primary' : 'text-text'
            }`}
          >
            <span className="min-w-0 flex-1 truncate">{option.label}</span>
            {selected ? (
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <path d="M4 10.5l4 4 8-9" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
};
