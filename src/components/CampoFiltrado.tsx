import { forwardRef, useCallback, useRef, useState, type InputHTMLAttributes } from 'react';
import { darPaso } from '../utils/entero';
import { PasosNumero } from './PasosNumero';
import { inputClass } from './ui';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'inputMode'> & { hasError?: boolean };

/** Deja en el campo solo lo permitido, sin mover el cursor al corregir en el medio. */
const dejarSolo = (input: HTMLInputElement, filtrar: (valor: string) => string) => {
  const filtrado = filtrar(input.value);
  if (filtrado === input.value) return;
  const cursor = filtrar(input.value.slice(0, input.selectionStart ?? input.value.length)).length;
  input.value = filtrado;
  input.setSelectionRange(cursor, cursor);
};

/** "1.500" son miles; "1,5" o un "1.50" pegado traen decimales, que en un entero no van. */
const parteEntera = (valor: string) => valor.replace(/^(\D*\d+)(?:,.*|\.\d{1,2})$/, '$1').replace(/\D/g, '');

const PASOS_TECLADO: Record<string, number | undefined> = { ArrowUp: 1, ArrowDown: -1, PageUp: 10, PageDown: -10 };

interface EnteroProps extends Props {
  /** Cantidad máxima de dígitos que se pueden escribir. */
  digitos: number;
  minimo?: number;
  maximo?: number;
  /** Desde dónde cuentan las flechas si el campo está vacío: el número que se ve de ejemplo. */
  vacio?: number;
  /** Sin flechas ni aviso, para un campo que ya tiene sus propios botones. El número igual queda entero. */
  compacto?: boolean;
}

/**
 * Número entero (cantidades, stock, días). Un `type="number"` del navegador deja escribir "e", "+" y "-"
 * y cambia el valor con la rueda del mouse; acá solo entran dígitos y las flechas son nuestras. Sirve con `register` y controlado.
 */
export const EnteroInput = forwardRef<HTMLInputElement, EnteroProps>(function EnteroInput(
  {
    digitos, minimo = 0, maximo = 10 ** digitos - 1, vacio = 0, compacto = false,
    hasError = false, onChange, onFocus, onBlur, onKeyDown, className, disabled, readOnly, ...props
  }, ref,
) {
  const campo = useRef<HTMLInputElement | null>(null);
  const guardarCampo = useCallback((nodo: HTMLInputElement | null) => {
    campo.current = nodo;
    if (typeof ref === 'function') ref(nodo);
    else if (ref) ref.current = nodo;
  }, [ref]);
  /** Se escribió una coma o un punto: lo que sigue no se suma, y sin esto "1,5" terminaría en 15. */
  const decimales = useRef(false);
  const anterior = useRef('');
  const [avisa, setAvisa] = useState(false);

  /** Escribe el número como si lo tecleara la persona: así se enteran por igual `register` y un campo controlado. */
  const sumar = (paso: number) => {
    const input = campo.current;
    if (!input || disabled || readOnly) return;
    const siguiente = String(darPaso(input.value, paso, { minimo, maximo, vacio }));
    if (siguiente === input.value) return;
    decimales.current = false;
    anterior.current = '';
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, siguiente);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };

  const input = (
    <input
      autoComplete="off"
      {...props}
      ref={guardarCampo}
      type="text"
      inputMode="numeric"
      disabled={disabled}
      readOnly={readOnly}
      className={className ?? `${inputClass(hasError)} tabular-nums ${compacto ? '' : 'pr-[92px] sm:pr-10'}`}
      onKeyDown={(event) => {
        const paso = PASOS_TECLADO[event.key];
        if (paso !== undefined && !event.altKey && !event.ctrlKey && !event.metaKey) {
          event.preventDefault();
          sumar(paso);
        }
        onKeyDown?.(event);
      }}
      onFocus={(event) => {
        anterior.current = event.target.value;
        onFocus?.(event);
      }}
      onBlur={(event) => {
        decimales.current = false;
        setAvisa(false);
        onBlur?.(event);
      }}
      onChange={(event) => {
        const input = event.target;
        const agregaAlFinal = input.value.length > anterior.current.length && input.value.startsWith(anterior.current);
        const separador = /[.,]$|,/.test(input.value);
        decimales.current = separador || (decimales.current && agregaAlFinal);
        setAvisa(decimales.current);
        if (decimales.current && !separador) input.value = anterior.current;
        dejarSolo(input, (valor) => parteEntera(valor).slice(0, digitos));
        anterior.current = input.value;
        onChange?.(event);
      }}
    />
  );
  if (compacto) return input;
  return (
    <>
      <div className="relative min-w-0">
        {input}
        <PasosNumero onPaso={sumar} disabled={disabled || readOnly} />
      </div>
      {avisa && <p role="status" className="mt-1 text-[12.5px] text-text-3">Va un número entero, sin puntos ni comas.</p>}
    </>
  );
});

/** Teléfono: solo dígitos, espacios y + - ( ). El formato completo lo revisa cada esquema. */
export const TelefonoInput = forwardRef<HTMLInputElement, Props>(function TelefonoInput(
  { hasError = false, onChange, className, ...props }, ref,
) {
  return (
    <input
      {...props}
      ref={ref}
      type="tel"
      className={className ?? inputClass(hasError)}
      onChange={(event) => {
        dejarSolo(event.target, (valor) => valor.replace(/[^\d +()-]/g, '').trimStart());
        onChange?.(event);
      }}
    />
  );
});

/** Porcentaje escrito como texto ("12,5"): sin letras. El signo queda para que el esquema avise que no va. */
export const PorcentajeInput = forwardRef<HTMLInputElement, Props>(function PorcentajeInput(
  { hasError = false, onChange, className, ...props }, ref,
) {
  return (
    <input
      autoComplete="off"
      {...props}
      ref={ref}
      type="text"
      inputMode="decimal"
      className={className ?? inputClass(hasError)}
      onChange={(event) => {
        dejarSolo(event.target, (valor) => valor.replace(/[^\d.,-]/g, ''));
        onChange?.(event);
      }}
    />
  );
});
