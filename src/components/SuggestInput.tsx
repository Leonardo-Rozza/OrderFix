import {
  forwardRef,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type AriaAttributes,
  type KeyboardEvent as ReactKeyboardEvent,
  type Ref,
} from 'react';
import { createPortal } from 'react-dom';
import { useAnchoredPopover } from '../hooks/useAnchoredPopover';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { enfocarAlCerrar } from '../utils/enfocarAlCerrar';
import { filtrarSugerencias, sugerenciaIgual, suggestionId, type Sugerencia } from '../utils/sugerencias';
import { SuggestionList } from './SuggestionList';
import { SuggestSheet } from './SuggestSheet';
import { inputClass } from './ui';

export interface SuggestInputProps
  extends Pick<AriaAttributes, 'aria-describedby' | 'aria-invalid' | 'aria-required'> {
  id: string;
  name?: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  suggestions: readonly Sugerencia[];
  /** El mismo texto que la etiqueta visible; en táctil es también el título del panel. */
  label: string;
  /** Nombre de la lista para lectores de pantalla: "Sugerencias de marca". */
  listLabel: string;
  /** Texto del buscador en táctil: "Buscá o escribí otra marca". */
  searchPlaceholder: string;
  placeholder?: string;
  maxLength?: number;
  hasError?: boolean;
  /** Táctil: quien usa el campo muestra su propio panel, por ejemplo para encadenar dos. */
  onOpenSheet?: () => void;
}

const SIN_COINCIDENCIAS = 'No está en la lista. Se guarda como lo escribiste.';

/** Escritorio: el campo mismo busca y la lista se despliega pegada a él. */
const SuggestField = forwardRef<HTMLInputElement, SuggestInputProps>(function SuggestField({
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
  'aria-describedby': describedBy,
  'aria-invalid': invalid,
  'aria-required': required,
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
      <SuggestionList
        id={listId}
        label={listLabel}
        options={options}
        active={active}
        value={value}
        onActive={setActive}
        onPick={pick}
        listRef={listRef}
        className="ofx-scroll min-h-0 flex-1 overscroll-contain overflow-y-auto py-1"
        optionClassName="px-3 py-2 text-[13.5px]"
      />
      <p role="status" className="px-3 py-3 text-[13px] text-text-2 empty:hidden">
        {options.length === 0 ? SIN_COINCIDENCIAS : null}
      </p>
    </div>
  ) : null;

  return (
    <div ref={rootRef} className="relative min-w-0">
      <input
        aria-describedby={describedBy}
        aria-invalid={invalid}
        aria-required={required}
        {...(enabled ? {
          role: 'combobox',
          'aria-autocomplete': 'list' as const,
          'aria-expanded': visible,
          'aria-controls': visible ? listId : undefined,
          'aria-activedescendant': visible && options[active] ? suggestionId(listId, active) : undefined,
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

/** Táctil: el campo es un botón que abre el panel con la lista. */
const SuggestTrigger = forwardRef<HTMLButtonElement, SuggestInputProps & { expanded: boolean; onOpen: () => void }>(function SuggestTrigger({
  id, name, label, value, placeholder, hasError = false, expanded, onOpen,
  'aria-describedby': describedBy,
  'aria-invalid': invalid,
  'aria-required': required,
}, ref) {
  return (
    <button
      ref={ref}
      type="button"
      id={id}
      name={name}
      aria-describedby={describedBy}
      aria-invalid={invalid}
      aria-required={required}
      aria-label={value ? `${label}: ${value}` : label}
      aria-haspopup="dialog"
      aria-expanded={expanded}
      onClick={onOpen}
      className={`${inputClass(hasError)} flex touch-manipulation items-center justify-between gap-2 text-left disabled:cursor-not-allowed disabled:opacity-60`}
    >
      <span className={`min-w-0 flex-1 truncate ${value ? 'text-text' : 'text-text-3'}`}>{value || placeholder}</span>
      <svg className="h-4 w-4 shrink-0 text-text-3" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M6 8l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
});

const SuggestTouch = forwardRef<HTMLButtonElement, SuggestInputProps>(function SuggestTouch(props, ref) {
  const [open, setOpen] = useState(false);
  const { id, label, value, onChange, onBlur, onOpenSheet, suggestions, listLabel, searchPlaceholder, maxLength } = props;
  const cerrar = (next?: string) => enfocarAlCerrar(() => {
    if (next !== undefined) onChange(next);
    onBlur?.();
    setOpen(false);
  }, id);

  return (
    <>
      <SuggestTrigger {...props} ref={ref} expanded={open} onOpen={onOpenSheet ?? (() => setOpen(true))} />
      {open ? (
        <SuggestSheet
          title={label}
          step={id}
          value={value}
          suggestions={suggestions}
          listLabel={listLabel}
          searchPlaceholder={searchPlaceholder}
          maxLength={maxLength}
          onPick={(next) => {
            cerrar(next);
            return false;
          }}
          onClose={() => cerrar()}
        />
      ) : null}
    </>
  );
});

/** La misma condición con la que index.css agranda los campos para el dedo. */
const TACTIL = '(max-width: 639px), (hover: none), (pointer: coarse)';

/**
 * Campo de texto que además sugiere. Lo escrito siempre vale: nada queda resaltado al escribir, así que Enter o Tab
 * nunca lo cambian por algo parecido. En pantallas táctiles la lista se abre en un panel. Sin sugerencias es
 * un campo de texto común.
 */
export const SuggestInput = forwardRef<HTMLElement, SuggestInputProps>(function SuggestInput(props, ref) {
  const tactil = useMediaQuery(TACTIL, false);
  return tactil && props.suggestions.length > 0
    ? <SuggestTouch {...props} ref={ref as Ref<HTMLButtonElement>} />
    : <SuggestField {...props} ref={ref as Ref<HTMLInputElement>} />;
});
