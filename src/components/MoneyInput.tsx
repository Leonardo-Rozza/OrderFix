import { forwardRef, useCallback, useLayoutEffect, useRef, useState, type InputHTMLAttributes } from 'react';
import { inputClass } from './ui';

const fmt = new Intl.NumberFormat('es-AR');
// Con centavos se muestran tal cual vienen (1234,5), nunca redondeados a pesos.
const fmtCents = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 });

// Tope de 8 dígitos ($99.999.999): de sobra para una reparación y es el máximo
// del DECIMAL(10,2) del backend — con 9 dígitos desborda y devuelve un 409
// engañoso ("Ya existe un registro con esos datos").
const MAX_DIGITOS = 8;

/** "40.000" | "$ 40000,–" | basura → 40000; vacío → ''. Solo enteros (pesos). */
const parse = (value: string, maxDigits: number): number | '' => {
  const digits = value.replace(/\D/g, '').slice(0, maxDigits);
  return digits ? Number(digits) : '';
};

/**
 * Con centavos la coma decimal manda: "1.234,5" → 1234.5. Devuelve también el texto
 * normalizado, porque "1.234," todavía no cambia el valor pero la coma debe seguir ahí.
 */
const parseCents = (raw: string, maxDigits: number): { value: number | ''; draft: string } => {
  const comma = raw.indexOf(',');
  const digits = (comma < 0 ? raw : raw.slice(0, comma)).replace(/\D/g, '').slice(0, maxDigits);
  const cents = comma < 0 ? null : raw.slice(comma + 1).replace(/\D/g, '').slice(0, 2);
  const whole = digits ? fmt.format(Number(digits)) : cents === null ? '' : '0';
  const draft = cents === null ? whole : `${whole},${cents}`;
  const value = whole === '' ? '' : Number(`${digits || '0'}${cents ? `.${cents}` : ''}`);
  return { value, draft };
};

const entroJunto = (event: InputEvent) => event.inputType === 'insertFromPaste' || !!event.data?.includes('.');
const puntoPegadoComoComa = (raw: string) => (/^\d+\.\d{1,2}$/.test(raw.trim()) ? raw.replace('.', ',') : raw);

const AVISO_SIN_CENTAVOS = 'Este monto va en pesos enteros, sin centavos.';

/**
 * El punto del teclado numérico, o un "1234.50" pegado, es la coma decimal. Los demás puntos son
 * separadores de miles que dejó el formato (al borrar un dígito de "1.234" queda "1.34").
 */
const puntoDecimalComoComa = (raw: string, caret: number, event: InputEvent): string => {
  if (event.data === '.' && raw[caret - 1] === '.' && !raw.includes(',')) {
    return `${raw.slice(0, caret - 1)},${raw.slice(caret)}`;
  }
  // Pegado, dictado o teclado de celular: el texto entra de una vez y trae su propio punto.
  return entroJunto(event) ? puntoPegadoComoComa(raw) : raw;
};

const displayValue = (value: number | '' | undefined, cents: boolean) =>
  value === '' || value === undefined || value === null || Number.isNaN(value)
    ? ''
    : (cents ? fmtCents : fmt).format(value);

/** Devuelve la posición posterior al n-ésimo dígito (o coma decimal, con centavos) del valor formateado. */
const caretAfterDigits = (display: string, digitCount: number, significant: RegExp) => {
  if (digitCount <= 0) return 0;
  let seen = 0;
  for (let index = 0; index < display.length; index += 1) {
    if (significant.test(display[index])) seen += 1;
    if (seen === digitCount) return index + 1;
  }
  return display.length;
};

type NativeInputProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'className' | 'inputMode' | 'onChange' | 'type' | 'value'
>;

interface MoneyInputProps extends NativeInputProps {
  /** Número crudo para el form; '' cuando está vacío (compatible con los esquemas Zod). */
  value: number | '' | undefined;
  onChange: (value: number | '') => void;
  hasError?: boolean;
  className?: string;
  /**
   * Acepta hasta 2 decimales con coma (costos del inventario, 1234,50). Sin esto el campo es de
   * pesos enteros: lo que sigue a la coma no se toma y se avisa, para que 40,5 no termine en 405.
   */
  cents?: boolean;
  /** Signo que se muestra a la izquierda. En dólares el tope es 9999,99 (4 dígitos enteros) salvo que se indique otro. */
  currency?: 'ARS' | 'USD';
  /** Dígitos enteros que acepta; por defecto 8 en pesos y 4 en dólares. */
  maxDigits?: number;
}

/**
 * Input de montos en pesos: muestra el separador de miles mientras se escribe
 * (40000 → 40.000) y entrega el number crudo al form.
 */
export const MoneyInput = forwardRef<HTMLInputElement, MoneyInputProps>(function MoneyInput({
  value,
  onChange,
  hasError = false,
  placeholder = '0',
  disabled,
  className = '',
  cents = false,
  currency = 'ARS',
  maxDigits,
  'aria-invalid': ariaInvalid,
  onBlur,
  ...inputProps
}, forwardedRef) {
  const digitLimit = maxDigits ?? (currency === 'USD' ? 4 : MAX_DIGITOS);
  const inputRef = useRef<HTMLInputElement>(null);
  const requestedCaretRef = useRef<number | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  /** Pesos enteros: se escribió una coma, así que los dígitos que siguen son centavos. */
  const escribiendoCentavosRef = useRef(false);
  const [avisaSinCentavos, setAvisaSinCentavos] = useState(false);
  // El borrador solo vale mientras siga diciendo lo mismo que el valor (si el form lo resetea, manda el valor).
  const display = cents && draft !== null && parseCents(draft, digitLimit).value === value
    ? draft
    : displayValue(value, cents);
  const setInputRef = useCallback((node: HTMLInputElement | null) => {
    inputRef.current = node;
    if (typeof forwardedRef === 'function') forwardedRef(node);
    else if (forwardedRef) forwardedRef.current = node;
  }, [forwardedRef]);

  const restoreCaret = () => {
    const input = inputRef.current;
    const requestedCaret = requestedCaretRef.current;
    if (!input || requestedCaret === null || document.activeElement !== input) return;
    const nextCaret = caretAfterDigits(input.value, requestedCaret, cents ? /[\d,]/ : /\d/);
    input.setSelectionRange(nextCaret, nextCaret);
    requestedCaretRef.current = null;
  };

  // El formateo agrega puntos; se conserva la posición según la cantidad de dígitos
  // a la izquierda para que editar en el medio no salte siempre al final.
  useLayoutEffect(restoreCaret, [display, cents]);

  return (
    <div className="min-w-0">
      <div className="relative">
        <span
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[14px] font-semibold text-text-3"
          aria-hidden="true"
        >
          {currency === 'USD' ? 'US$' : '$'}
        </span>
        <input
          {...inputProps}
          ref={setInputRef}
          type="text"
          onBlur={(event) => {
            escribiendoCentavosRef.current = false;
            onBlur?.(event);
          }}
          inputMode={cents ? 'decimal' : 'numeric'}
          autoComplete="off"
          value={display}
          onChange={(event) => {
            const typed = event.currentTarget.value;
            const selectionStart = event.currentTarget.selectionStart ?? typed.length;
            const nativeEvent = event.nativeEvent as InputEvent;
            const raw = cents
              ? puntoDecimalComoComa(typed, selectionStart, nativeEvent)
              : nativeEvent.inputType === 'insertFromPaste' ? puntoPegadoComoComa(typed) : typed;
            requestedCaretRef.current = Math.min(
              raw.slice(0, selectionStart).replace(cents ? /[^\d,]/g : /\D/g, '').length,
              digitLimit + (cents ? 3 : 0),
            );
            if (cents) {
              const parsed = parseCents(raw, digitLimit);
              setDraft(parsed.draft);
              onChange(parsed.value);
            } else {
              const agregaAlFinal = typed.length > display.length && selectionStart === typed.length;
              const [pesos, ...centavos] = raw.split(',');
              const sinCentavos = centavos.length > 0 || (escribiendoCentavosRef.current && agregaAlFinal);
              escribiendoCentavosRef.current = sinCentavos;
              setAvisaSinCentavos(sinCentavos);
              onChange(centavos.length === 0 && sinCentavos ? value ?? '' : parse(pesos, digitLimit));
            }

            // Si el valor numérico no cambió (p. ej. se borró un separador), React
            // puede no renderizar de nuevo. Restauramos igualmente el caret en el frame.
            window.requestAnimationFrame(restoreCaret);
          }}
          aria-invalid={hasError ? true : ariaInvalid}
          className={`${inputClass(hasError)} ${currency === 'USD' ? 'pl-12' : 'pl-8'} ${className}`}
          placeholder={placeholder}
          disabled={disabled}
        />
      </div>
      {avisaSinCentavos && <p role="status" className="mt-1 text-[12.5px] text-text-3">{AVISO_SIN_CENTAVOS}</p>}
    </div>
  );
});
