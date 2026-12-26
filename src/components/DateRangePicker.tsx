import { useId, useState } from 'react';
import {
  autoUpdate, flip, FloatingFocusManager, FloatingPortal, offset, shift,
  useClick, useDismiss, useFloating, useInteractions, useRole,
} from '@floating-ui/react';
import { DayPicker, type DateRange } from '@daypicker/react';
import { es } from '@daypicker/react/locale';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { argentineDate } from '../utils/exportPeriod';
import { formatCalendarDate, parseCalendarDate } from '../utils/dateInput';
import { formatDay, formatPeriod } from '../utils/formatPeriod';
import { Modal } from './Modal';
import './date-calendar.css';

export interface PeriodRange {
  /** Inclusive first day, `YYYY-MM-DD`, or an empty string. */
  desde: string;
  /** Inclusive last day, `YYYY-MM-DD`, or an empty string. */
  hasta: string;
}

interface Props {
  /** Names the trigger and the dialog, e.g. "Período". */
  label: string;
  value: PeriodRange;
  /** Called with a complete, valid range. */
  onApply: (range: PeriodRange) => void;
  /** Called by "Limpiar" when a range was applied; without it the button only clears the selection. */
  onClear?: () => void;
  /** Last selectable day. Defaults to today in Argentina. */
  max?: string;
  /** Longest range, in days. */
  maxDays?: number;
  id?: string;
  /** Extra classes for the trigger, e.g. to make it full width on a phone. */
  className?: string;
}

const dayLabel = new Intl.DateTimeFormat('es-AR', { dateStyle: 'full' });
const DAY_MS = 86_400_000;

/** Inclusive number of days. The noon hour in `parseCalendarDate` keeps daylight saving from skewing it. */
const countDays = (from: Date, to: Date) => Math.round((to.getTime() - from.getTime()) / DAY_MS) + 1;

const ghostButton = 'min-h-11 rounded-btn px-3 text-[13px] font-semibold text-text-2 hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]';
const primaryButton = 'min-h-11 rounded-btn bg-primary px-4 text-[13px] font-bold text-primary-fg hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-40';

const monthStart = (date: Date) => {
  const first = new Date(date);
  first.setDate(1);
  return first;
};

export function DateRangePicker({ label, value, onApply, onClear, max, maxDays = 366, id: providedId, className = '' }: Props) {
  const generatedId = useId();
  const id = providedId ?? generatedId;
  const dialogId = `${id}-dialog`;
  const statusId = `${id}-status`;
  // Two months and the anchored panel need room both ways: a landscape phone is wide but short.
  const wide = useMediaQuery('(min-width: 768px) and (min-height: 640px)');
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DateRange | undefined>();

  const maxValue = max ?? (() => {
    const { year, month, day } = argentineDate(new Date());
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  })();
  const maximum = parseCalendarDate(maxValue) ?? new Date();
  const applied = value.desde && value.hasta ? value : undefined;

  const { refs, floatingStyles, context } = useFloating({
    open: open && wide,
    onOpenChange: (next) => { if (next) openPanel(); else setOpen(false); },
    placement: 'bottom-start',
    strategy: 'fixed',
    whileElementsMounted: autoUpdate,
    middleware: [offset(8), flip({ padding: 8 }), shift({ padding: 8, crossAxis: true })],
  });
  const { getReferenceProps, getFloatingProps } = useInteractions([
    useClick(context),
    useDismiss(context),
    useRole(context, { role: 'dialog' }),
  ]);

  const openPanel = () => {
    const from = applied ? parseCalendarDate(applied.desde) : undefined;
    const to = applied ? parseCalendarDate(applied.hasta) : undefined;
    // A reversed range (from a stale link) is not a valid starting point.
    setDraft(from && to && from <= to ? { from, to } : undefined);
    setOpen(true);
  };
  // The modal restores the focus itself; the floating panel does it through its focus manager.
  const closePanel = () => setOpen(false);

  const from = draft?.from;
  const to = draft?.to;
  const days = from && to ? countDays(from, to) : 0;
  const tooLong = days > maxDays;
  const draftFrom = from ? formatCalendarDate(from) : '';
  const draftTo = to ? formatCalendarDate(to) : '';

  const onDayClick = (day: Date) => {
    // Complete range, or a click before the first day: begin a new one. Otherwise the click closes the range.
    if (!from || to || day < from) setDraft({ from: day, to: undefined });
    else setDraft({ from, to: day });
  };

  const apply = () => {
    if (!from || !to || tooLong) return;
    onApply({ desde: draftFrom, hasta: draftTo });
    closePanel();
  };
  const clear = () => {
    if ((value.desde || value.hasta) && onClear) {
      onClear();
      closePanel();
      return;
    }
    setDraft(undefined);
  };

  const initialMonth = (() => {
    const anchor = applied ? parseCalendarDate(applied.desde) : undefined;
    if (anchor) return monthStart(anchor);
    const start = monthStart(maximum);
    if (wide) start.setMonth(start.getMonth() - 1);
    return start;
  })();

  const message = tooLong
    ? { tone: 'error', text: `Elegiste ${days} días. El máximo es ${maxDays} (un año): acortá el período.` }
    : !from
      ? { tone: 'hint', text: 'Elegí el día inicial y el final.' }
      : !to
        ? { tone: 'hint', text: 'Elegí el día final' }
        : { tone: 'hint', text: `${days} ${days === 1 ? 'día' : 'días'}: ${formatPeriod(draftFrom, draftTo)}` };

  const body = (
    <>
      <p
        id={statusId}
        role={message.tone === 'error' ? 'alert' : 'status'}
        className={`mb-2 min-h-5 text-[13px] ${message.tone === 'error' ? 'font-semibold text-danger-fg' : 'text-text-2'}`}
      >
        {message.text}
      </p>
      <DayPicker
        className="ofx-calendar ofx-calendar--range"
        mode="range"
        locale={es}
        weekStartsOn={1}
        numberOfMonths={wide ? 2 : 1}
        defaultMonth={initialMonth}
        endMonth={maximum}
        disabled={{ after: maximum }}
        selected={draft}
        onDayClick={onDayClick}
        navLayout="around"
        labels={{
          labelPrevious: () => 'Mes anterior',
          labelNext: () => 'Mes siguiente',
          labelNav: () => 'Navegación del calendario',
          labelDayButton: (date, modifiers) => `${dayLabel.format(date)}${modifiers.today ? ', hoy' : ''}${modifiers.range_start ? ', primer día' : ''}${modifiers.range_end ? ', último día' : ''}`,
        }}
      />
    </>
  );
  const actions = (
    <div className="flex items-center justify-between gap-2">
      <button type="button" onClick={clear} className={ghostButton}>Limpiar</button>
      <button type="button" onClick={apply} disabled={!from || !to || tooLong} aria-describedby={statusId} className={primaryButton}>Aplicar</button>
    </div>
  );

  // A link may carry only one end; the trigger says so instead of pretending nothing is chosen.
  const text = applied
    ? formatPeriod(applied.desde, applied.hasta)
    : value.desde
      ? `Desde el ${formatDay(value.desde)}`
      : value.hasta
        ? `Hasta el ${formatDay(value.hasta)}`
        : 'Elegí las fechas';

  return (
    <>
      <button
        {...(wide ? getReferenceProps() : { onClick: open ? closePanel : openPanel })}
        ref={refs.setReference}
        id={id}
        type="button"
        aria-label={`${label}: ${text}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? dialogId : undefined}
        className={`inline-flex min-h-11 touch-manipulation items-center gap-2 rounded-md border border-border-strong bg-surface px-3 text-[13.5px] font-semibold text-text transition hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] ${className}`}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-text-2">
          <path d="M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" />
        </svg>
        <span className={value.desde || value.hasta ? '' : 'text-text-2'}>{text}</span>
      </button>

      {open && wide && (
        <FloatingPortal>
          <FloatingFocusManager context={context} modal>
            <div
              {...getFloatingProps()}
              // Floating UI exposes a callback ref here; this does not read ref.current.
              // eslint-disable-next-line react-hooks/refs
              ref={refs.setFloating}
              id={dialogId}
              aria-label={label}
              style={floatingStyles}
              className="ofx-scroll z-[120] max-h-[calc(100dvh-16px)] w-[640px] max-w-[calc(100vw-16px)] overflow-y-auto overscroll-contain rounded-xl border border-border-strong bg-surface p-4 text-text shadow-lg outline-none"
            >
              {body}
              <div className="mt-3 border-t border-border pt-3">{actions}</div>
            </div>
          </FloatingFocusManager>
        </FloatingPortal>
      )}

      {open && !wide && (
        <Modal isOpen onClose={closePanel} title={label} size="sm" footer={actions}>
          <div id={dialogId}>{body}</div>
        </Modal>
      )}
    </>
  );
}
