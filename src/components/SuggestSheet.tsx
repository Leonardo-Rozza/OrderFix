import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { useKeyboardInset } from '../hooks/useKeyboardInset';
import { useSheetMotion } from '../hooks/useSheetMotion';
import { filtrarSugerencias, sugerenciaIgual, suggestionId, type Sugerencia } from '../utils/sugerencias';
import { Modal } from './Modal';
import { SuggestionList } from './SuggestionList';
import { btnGhost, btnPrimary, inputClass } from './ui';

/** Cabecera y buscador, y cada fila con su línea. Solo estima el alto con que se abre. */
const ALTO_FIJO = 142;
const ALTO_FILA = 49;

/** Nunca más bajo que esto: el buscador tiene que quedar por encima del teclado antes de que el panel crezca. */
const ALTO_MINIMO = '70%';

const SIN_RESTAURAR = { current: false };

interface PanelProps {
  value: string;
  suggestions: readonly Sugerencia[];
  listLabel: string;
  searchPlaceholder: string;
  maxLength?: number;
  listRef: RefObject<HTMLUListElement | null>;
  onSearch: () => void;
  onPick: (value: string) => void;
}

const Panel = ({ value, suggestions, listLabel, searchPlaceholder, maxLength, listRef, onSearch, onPick }: PanelProps) => {
  const listId = `${useId()}-sugerencias`;
  // Un valor escrito a mano vuelve al buscador para corregirlo; uno de la lista ya se ve marcado en ella.
  const [query, setQuery] = useState(() => (sugerenciaIgual(suggestions, value) ? '' : value));
  const [typed, setTyped] = useState(false);
  const [active, setActive] = useState(-1);
  const [elegida, setElegida] = useState(value);
  const searchRef = useRef<HTMLInputElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const keyboard = useKeyboardInset();

  const options = useMemo(
    () => (typed ? filtrarSugerencias(suggestions, query) : [...suggestions]),
    [query, suggestions, typed],
  );
  const igual = sugerenciaIgual(suggestions, query);
  const libre = typed && !igual ? query.trim() : '';

  // Sin `scrollIntoView`: movería también el panel, que en este momento está entrando.
  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    const marcada = listRef.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (scroller && marcada) scroller.scrollTop = marcada.offsetTop - (scroller.clientHeight - marcada.offsetHeight) / 2;
  }, [listRef]);

  useEffect(() => {
    if (active >= 0) listRef.current?.children[active]?.scrollIntoView?.({ block: 'nearest' });
  }, [active, listRef]);

  const elegir = (next: string) => {
    // Que se vea marcada mientras el panel sale.
    flushSync(() => setElegida(next));
    onPick(next);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((current) => (event.key === 'ArrowDown'
        ? Math.min(current + 1, options.length - 1)
        : Math.max(current - 1, -1)));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const siguiente = options[active]?.label ?? igual?.label ?? (options.length === 0 ? libre : '');
      if (siguiente) elegir(siguiente);
      // Quedó a medio escribir: guardar el teclado deja ver las coincidencias.
      else event.currentTarget.blur();
    }
  };

  return (
    <div className="relative z-[1] flex min-h-0 flex-1 flex-col bg-surface">
      <div className="shrink-0 border-b border-border px-4 pb-3 pt-1">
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
          onFocus={onSearch}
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
        data-sheet-scroller
        // Al recorrer la lista el teclado estorba: se guarda solo.
        onTouchMove={() => searchRef.current?.blur()}
        style={{ paddingBottom: keyboard > 0 ? keyboard : 'env(safe-area-inset-bottom, 0px)' }}
        className="ofx-scroll relative min-h-0 flex-1 overscroll-contain overflow-y-auto"
      >
        <SuggestionList
          id={listId}
          label={listLabel}
          options={options}
          active={active}
          value={elegida}
          onActive={setActive}
          onPick={(sugerencia) => elegir(sugerencia.label)}
          listRef={listRef}
          className="divide-y divide-border"
          optionClassName="min-h-12 px-4 py-3 text-[16px] active:bg-primary-soft"
        />
        <div className="space-y-3 p-4 empty:hidden">
          {libre && options.length === 0 ? <p role="status" className="text-[14px] text-text-2">No está en la lista.</p> : null}
          {libre ? (
            <button type="button" className={`${options.length === 0 ? btnPrimary : btnGhost} w-full`} onClick={() => elegir(libre)}>
              <span className="truncate">Usar «{libre}»</span>
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
};

interface SuggestSheetProps extends Omit<PanelProps, 'listRef' | 'onSearch' | 'onPick'> {
  title: string;
  /** Identifica el paso: al cambiar, el contenido se desliza al siguiente sin cerrar el panel. */
  step: string;
  /** Paso anterior, si este se abrió desde otro. */
  back?: { label: string; onBack: () => void };
  /** Devuelve true si el panel sigue abierto con otro paso. */
  onPick: (value: string) => boolean;
  onClose: () => void;
}

/**
 * Panel táctil para elegir de una lista: sube desde abajo con el alto que necesita y crece al buscar. No depende de dónde
 * está el campo, así que el teclado nunca hace que la lista tape lo que se escribe. El teclado aparece solo al tocar el
 * buscador. Quien lo abre decide a dónde va el foco al cerrarse.
 */
export const SuggestSheet = ({ title, step, back, onPick, onClose, suggestions, ...panel }: SuggestSheetProps) => {
  const [buscandoEn, setBuscandoEn] = useState<string | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const primerPaso = useRef(step);

  const height = buscandoEn === step
    ? '100%'
    : `min(100%, max(${ALTO_MINIMO}, calc(${ALTO_FIJO + suggestions.length * ALTO_FILA}px + env(safe-area-inset-bottom, 0px))))`;

  const cerrar = () => {
    const salir = prepararSalida();
    onClose();
    salir();
  };
  const { prepararSalida, prepararPaso } = useSheetMotion({ contentRef, height, step, forward: !!back, onDismiss: cerrar });

  // Al cambiar de paso, el lector de pantalla y el teclado físico siguen en la lista nueva.
  useLayoutEffect(() => {
    if (primerPaso.current === step) return;
    primerPaso.current = step;
    listRef.current?.focus({ preventScroll: true });
  }, [step]);

  return createPortal(
    <Modal
      isOpen
      onClose={cerrar}
      title={title}
      layer="guard"
      sheetHeight={height}
      headerStart={back ? (
        <button
          type="button"
          aria-label={`Volver a ${back.label}`}
          onClick={() => {
            prepararPaso();
            back.onBack();
          }}
          className="-ml-2 inline-flex h-11 shrink-0 items-center gap-1 rounded-lg px-2 text-[15px] font-bold text-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]"
        >
          <svg className="h-5 w-5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M12 5l-5 5 5 5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {back.label}
        </button>
      ) : undefined}
      initialFocusRef={listRef}
      restoreFocusOnCloseRef={SIN_RESTAURAR}
      bodyClassName="flex flex-col !overflow-hidden !p-0"
    >
      <div ref={contentRef} className="relative flex min-h-0 flex-1 flex-col overflow-clip">
        <Panel
          key={step}
          {...panel}
          suggestions={suggestions}
          listRef={listRef}
          onSearch={() => setBuscandoEn(step)}
          onPick={(next) => {
            const salir = prepararSalida();
            prepararPaso();
            if (!onPick(next)) salir();
          }}
        />
      </div>
    </Modal>,
    document.body,
  );
};
