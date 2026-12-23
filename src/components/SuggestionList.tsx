import type { Ref } from 'react';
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

export const SuggestionList = ({
  id, label, options, active, value, onActive, onPick, listRef, className = '', optionClassName = '',
}: Props) => (
  <ul ref={listRef} id={id} role="listbox" aria-label={label} tabIndex={-1} className={`outline-none empty:hidden ${className}`}>
    {options.map((option, index) => {
      const selected = option.label === value;
      return (
        <li
          key={option.label}
          id={suggestionId(id, index)}
          role="option"
          aria-selected={selected}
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
