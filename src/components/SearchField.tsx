import type { Ref } from 'react';

interface SearchFieldProps {
  /** Accessible name; the placeholder only hints what can be searched. */
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
  inputRef?: Ref<HTMLInputElement>;
  /** Enter, also the one a barcode reader sends after the code. */
  onEnter?: () => void;
}

/** Search box of the list toolbars: full width on the phone, up to 420px next to the other tools. */
export const SearchField = ({ label, placeholder, value, onChange, className = '', inputRef, onEnter }: SearchFieldProps) => (
  <div className={`relative w-full min-w-0 sm:w-auto sm:min-w-[220px] sm:max-w-[420px] sm:flex-1 lg:min-w-[280px] ${className}`}>
    <svg aria-hidden="true" viewBox="0 0 24 24" width={17} height={17} fill="none" stroke="var(--text-3)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2">
      <path d="m21 21-4.3-4.3M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z" />
    </svg>
    <input
      ref={inputRef}
      type="search"
      autoComplete="off"
      onKeyDown={onEnter && ((event) => {
        if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
        event.preventDefault();
        onEnter();
      })}
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      className="min-h-11 w-full min-w-0 rounded-md border border-border-strong bg-surface py-2 pl-9 pr-3 text-base text-text outline-none transition placeholder:text-text-3 focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] sm:text-[14px]"
    />
  </div>
);
