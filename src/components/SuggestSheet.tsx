import { forwardRef, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { useKeyboardInset } from '../hooks/useKeyboardInset';
import { filtrarSugerencias, sugerenciaIgual, suggestionId } from '../utils/sugerencias';
import { Modal } from './Modal';
import type { SuggestInputProps } from './SuggestInput';
import { SuggestionList } from './SuggestionList';
import { btnGhost, btnPrimary, inputClass } from './ui';

/** Desde acá buscar es más rápido que recorrer la lista: se abre con el teclado listo. */
const LISTA_LARGA = 25;

interface PanelProps extends Pick<SuggestInputProps, 'label' | 'value' | 'suggestions' | 'listLabel' | 'searchPlaceholder' | 'maxLength'> {
  searchRef: RefObject<HTMLInputElement | null>;
  listRef: RefObject<HTMLUListElement | null>;
  onPick: (value: string) => void;
}

const Panel = ({ value, suggestions, listLabel, searchPlaceholder, maxLength, searchRef, listRef, onPick }: PanelProps) => {
  const listId = `${useId()}-sugerencias`;
  // Un valor escrito a mano vuelve al buscador para corregirlo; uno de la lista ya se ve marcado en ella.
  const [query, setQuery] = useState(() => (sugerenciaIgual(suggestions, value) ? '' : value));
  const [typed, setTyped] = useState(false);
  const [active, setActive] = useState(-1);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const keyboard = useKeyboardInset();

  const options = useMemo(
    () => (typed ? filtrarSugerencias(suggestions, query) : [...suggestions]),
    [query, suggestions, typed],
  );
  const igual = sugerenciaIgual(suggestions, query);
  const libre = typed && !igual ? query.trim() : '';

  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: 'center' });
  }, [listRef]);

  useEffect(() => {
    if (active >= 0) listRef.current?.children[active]?.scrollIntoView?.({ block: 'nearest' });
  }, [active, listRef]);

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((current) => (event.key === 'ArrowDown'
        ? Math.min(current + 1, options.length - 1)
        : Math.max(current - 1, -1)));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const elegido = options[active]?.label ?? igual?.label ?? (options.length === 0 ? libre : '');
      if (elegido) onPick(elegido);
      // Quedó a medio escribir: guardar el teclado deja ver las coincidencias.
      else event.currentTarget.blur();
    }
  };

  return (
    <>
      <div className="shrink-0 border-b border-border px-4 py-3">
        <input
          ref={searchRef}
          type="text"
          role="combobox"
          aria-label={searchPlaceholder}
          aria-autocomplete="list"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={options[active] ? suggestionId(listId, active) : undefined}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="done"
          maxLength={maxLength}
          value={query}
          placeholder={searchPlaceholder}
          onChange={(event) => {
            setQuery(event.target.value);
            setTyped(true);
            setActive(-1);
            if (scrollerRef.current) scrollerRef.current.scrollTop = 0;
          }}
          onKeyDown={onKeyDown}
          className={inputClass()}
        />
      </div>
      <div
        ref={scrollerRef}
        // Al recorrer la lista el teclado estorba: se guarda solo.
        onTouchMove={() => searchRef.current?.blur()}
        style={{ paddingBottom: keyboard > 0 ? keyboard : 'env(safe-area-inset-bottom, 0px)' }}
        className="ofx-scroll min-h-0 flex-1 overscroll-contain overflow-y-auto"
      >
        <SuggestionList
          id={listId}
          label={listLabel}
          options={options}
          active={active}
          value={value}
          onActive={setActive}
          onPick={(sugerencia) => onPick(sugerencia.label)}
          listRef={listRef}
          className="divide-y divide-border"
          optionClassName="min-h-12 px-4 py-3 text-[16px]"
        />
        <div className="space-y-3 p-4 empty:hidden">
          {libre && options.length === 0 ? <p role="status" className="text-[14px] text-text-2">No está en la lista.</p> : null}
          {libre ? (
            <button type="button" className={`${options.length === 0 ? btnPrimary : btnGhost} w-full`} onClick={() => onPick(libre)}>
              <span className="truncate">Usar «{libre}»</span>
            </button>
          ) : null}
        </div>
      </div>
    </>
  );
};

/**
 * Versión táctil de `SuggestInput`: el campo abre una pantalla con el buscador fijo arriba y la lista debajo. No depende
 * de dónde está el campo, así que el teclado nunca hace que la lista tape lo que se escribe.
 */
export const SuggestSheet = forwardRef<HTMLButtonElement, SuggestInputProps>(function SuggestSheet({
  id, name, label, value, onChange, onBlur, suggestions, listLabel, searchPlaceholder, placeholder, maxLength, hasError = false, ...aria
}, ref) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const initialFocusRef = suggestions.length > LISTA_LARGA ? searchRef : listRef;

  const close = () => {
    setOpen(false);
    onBlur?.();
  };

  return (
    <>
      <button
        {...aria}
        ref={(node) => {
          triggerRef.current = node;
          if (typeof ref === 'function') ref(node);
          else if (ref) ref.current = node;
        }}
        type="button"
        id={id}
        name={name}
        aria-label={value ? `${label}: ${value}` : label}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          // Safari solo muestra el teclado si el foco llega dentro del mismo toque.
          flushSync(() => setOpen(true));
          initialFocusRef.current?.focus();
        }}
        className={`${inputClass(hasError)} flex touch-manipulation items-center justify-between gap-2 text-left disabled:cursor-not-allowed disabled:opacity-60`}
      >
        <span className={`min-w-0 flex-1 truncate ${value ? 'text-text' : 'text-text-3'}`}>{value || placeholder}</span>
        <svg className="h-4 w-4 shrink-0 text-text-3" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M6 8l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open ? createPortal(
        <Modal
          isOpen
          onClose={close}
          title={label}
          layer="guard"
          fullHeight
          initialFocusRef={initialFocusRef}
          restoreFocusRef={triggerRef}
          bodyClassName="flex flex-col !overflow-hidden !p-0"
        >
          <Panel
            label={label}
            value={value}
            suggestions={suggestions}
            listLabel={listLabel}
            searchPlaceholder={searchPlaceholder}
            maxLength={maxLength}
            searchRef={searchRef}
            listRef={listRef}
            onPick={(next) => {
              onChange(next);
              close();
            }}
          />
        </Modal>,
        document.body,
      ) : null}
    </>
  );
});
