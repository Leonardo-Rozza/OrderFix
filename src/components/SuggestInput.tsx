import {
  forwardRef,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type AriaAttributes,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { useAnchoredPopover } from '../hooks/useAnchoredPopover';
import { filtrarSugerencias, sugerenciaIgual, type Sugerencia } from '../utils/sugerencias';
import { inputClass } from './ui';

export interface SuggestInputProps
  extends Pick<AriaAttributes, 'aria-describedby' | 'aria-invalid' | 'aria-required'> {
  id: string;
  name?: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  suggestions: readonly Sugerencia[];
  /** Nombre de la lista para lectores de pantalla: "Sugerencias de marca". */
  listLabel: string;
  placeholder?: string;
  maxLength?: number;
  hasError?: boolean;
}

const SIN_COINCIDENCIAS = 'No está en la lista. Se guarda como lo escribiste.';

/**
 * Campo de texto que además sugiere. Lo escrito siempre vale: nada queda resaltado al escribir, así que Enter o Tab
 * nunca lo cambian por algo parecido. Sin sugerencias es un campo de texto común.
 */
export const SuggestInput = forwardRef<HTMLInputElement, SuggestInputProps>(function SuggestInput({
  id,
  name,
  value,
  onChange,
  onBlur,
  suggestions,
  listLabel,
  placeholder,
  maxLength,
  hasError = false,
  ...aria
}, ref) {
  const listId = `${useId()}-sugerencias`;
  const [open, setOpen] = useState(false);
  // Dentro de un diálogo la lista se monta en él, para que quede en su árbol accesible y no tapada.
  const [container, setContainer] = useState<HTMLElement | null>(null);
  // Al abrir se ve la lista entera, aunque el campo ya tenga un valor; recién al escribir se filtra.
  const [typed, setTyped] = useState(false);
  const [active, setActive] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const enabled = suggestions.length > 0;
  const visible = open && enabled;
  const { style, direction } = useAnchoredPopover(visible, rootRef);
  const options = useMemo(
    () => (typed ? filtrarSugerencias(suggestions, value) : [...suggestions]),
    [suggestions, typed, value],
  );
  const optionId = (index: number) => `${listId}-${index}`;

  useEffect(() => {
    if (!visible || active < 0) return;
    listRef.current?.children[active]?.scrollIntoView?.({ block: 'nearest' });
  }, [active, visible]);

  const show = () => {
    setContainer(rootRef.current?.closest<HTMLElement>('[data-modal-panel]') ?? document.body);
    setActive(-1);
    setOpen(true);
  };

  const pick = (sugerencia: Sugerencia) => {
    onChange(sugerencia.label);
    setTyped(false);
    setOpen(false);
  };

  const handleBlur = () => {
    setOpen(false);
    if (typed) {
      const igual = sugerenciaIgual(suggestions, value);
      if (igual && igual.label !== value) onChange(igual.label);
      setTyped(false);
    }
    onBlur?.();
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (!enabled) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!visible) show();
      else if (event.key === 'ArrowDown') setActive((current) => Math.min(current + 1, options.length - 1));
      else setActive((current) => Math.max(current - 1, -1));
    } else if (event.key === 'Enter' && visible && options[active]) {
      event.preventDefault();
      pick(options[active]);
    } else if (event.key === 'Escape' && visible) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    }
  };

  const popover = visible ? (
    <div
      style={style}
      data-placement={direction}
      // Tocar la lista o su barra no le saca el foco al campo.
      onMouseDown={(event) => event.preventDefault()}
      className="fixed z-[70] flex min-w-0 flex-col overflow-hidden rounded-lg border border-border-strong bg-surface shadow-lg"
    >
      <ul
        ref={listRef}
        id={listId}
        role="listbox"
        aria-label={listLabel}
        className="ofx-scroll min-h-0 flex-1 overscroll-contain overflow-y-auto py-1 empty:hidden"
      >
        {options.map((option, index) => (
          <li
            key={option.label}
            id={optionId(index)}
            role="option"
            aria-selected={option.label === value}
            onMouseEnter={() => setActive(index)}
            onClick={() => pick(option)}
            className={`flex min-h-11 cursor-pointer items-center px-3 py-2 text-[13.5px] sm:min-h-0 ${
              index === active ? 'bg-primary-soft' : ''
            } ${option.label === value ? 'font-bold text-primary' : 'text-text'}`}
          >
            <span className="min-w-0 flex-1 truncate">{option.label}</span>
          </li>
        ))}
      </ul>
      <p role="status" className="px-3 py-3 text-[13px] text-text-2 empty:hidden">
        {options.length === 0 ? SIN_COINCIDENCIAS : null}
      </p>
    </div>
  ) : null;

  return (
    <div ref={rootRef} className="relative min-w-0">
      <input
        {...aria}
        {...(enabled ? {
          role: 'combobox',
          'aria-autocomplete': 'list' as const,
          'aria-expanded': visible,
          'aria-controls': visible ? listId : undefined,
          'aria-activedescendant': visible && options[active] ? optionId(active) : undefined,
        } : {})}
        ref={ref}
        id={id}
        name={name}
        type="text"
        autoComplete="off"
        maxLength={maxLength}
        value={value}
        placeholder={placeholder}
        onChange={(event) => {
          onChange(event.target.value);
          setTyped(true);
          show();
          if (listRef.current) listRef.current.scrollTop = 0;
        }}
        onClick={show}
        onBlur={handleBlur}
        onKeyDown={onKeyDown}
        className={`${inputClass(hasError)} ${enabled ? 'pr-10' : ''}`}
      />
      {enabled ? (
        <svg
          className={`pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-3 transition-transform ${visible ? 'rotate-180' : ''}`}
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          aria-hidden="true"
        >
          <path d="M6 8l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : null}
      {popover && container ? createPortal(popover, container) : null}
    </div>
  );
});
