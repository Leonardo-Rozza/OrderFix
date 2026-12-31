import { forwardRef, useRef, useState, type InputHTMLAttributes } from 'react';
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

interface EnteroProps extends Props {
  /** Cantidad máxima de dígitos que se pueden escribir. */
  digitos: number;
  /** Para campos sin lugar para el aviso: el número igual queda entero. */
  sinAviso?: boolean;
}

/**
 * Número entero (cantidades, stock, días). Un `type="number"` del navegador deja escribir "e", "+" y "-"
 * y cambia el valor con la rueda del mouse; acá solo entran dígitos. Sirve con `register` y controlado.
 */
export const EnteroInput = forwardRef<HTMLInputElement, EnteroProps>(function EnteroInput(
  { digitos, hasError = false, sinAviso = false, onChange, onFocus, onBlur, className, ...props }, ref,
) {
  /** Se escribió una coma o un punto: lo que sigue no se suma, y sin esto "1,5" terminaría en 15. */
  const decimales = useRef(false);
  const anterior = useRef('');
  const [avisa, setAvisa] = useState(false);
  return (
    <>
      <input
        autoComplete="off"
        {...props}
        ref={ref}
        type="text"
        inputMode="numeric"
        className={className ?? inputClass(hasError)}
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
      {avisa && !sinAviso && <p role="status" className="mt-1 text-[12.5px] text-text-3">Va un número entero, sin puntos ni comas.</p>}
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
