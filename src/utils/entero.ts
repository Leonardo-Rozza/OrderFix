/**
 * Opciones de `register` para un número entero. El vacío es '' y no NaN (lo que da `valueAsNumber`):
 * react-hook-form vuelve a escribir el valor en el campo y ahí se leía "NaN".
 */
export const registroEntero = {
  setValueAs: (valor: unknown): number | '' => {
    if (valor === '' || valor === null || valor === undefined) return '';
    const numero = Number(valor);
    return Number.isNaN(numero) ? '' : numero;
  },
};

interface Limites {
  minimo: number;
  maximo: number;
  /** Desde dónde cuenta un campo vacío: el número que se ve de ejemplo. */
  vacio: number;
}

/** El número que queda al sumar o restar, siempre dentro de los límites. */
export const darPaso = (escrito: string, paso: number, { minimo, maximo, vacio }: Limites): number => {
  const actual = /^\d+$/.test(escrito) ? Number(escrito) : vacio;
  return Math.min(maximo, Math.max(minimo, actual + paso));
};
