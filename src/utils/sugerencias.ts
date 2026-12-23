export interface Sugerencia {
  /** Lo que se muestra y lo que queda escrito al elegirla. */
  label: string;
  /** Otros nombres con los que alguien la buscaría. */
  buscar?: readonly string[];
}

/** Sin acentos, mayúsculas ni espacios de más, para comparar de forma tolerante. */
export const normalizar = (texto: string) =>
  texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');

const sinEspacios = (texto: string) => normalizar(texto).replace(/ /g, '');

const coincide = (sugerencia: Sugerencia, palabras: string[], junto: string) =>
  [sugerencia.label, ...(sugerencia.buscar ?? [])].some((nombre) => {
    const normalizado = normalizar(nombre);
    return palabras.every((palabra) => normalizado.includes(palabra)) || sinEspacios(nombre).includes(junto);
  });

/** Lo que empieza con el texto va primero; el resto conserva el orden de la lista. */
export const filtrarSugerencias = (sugerencias: readonly Sugerencia[], texto: string): Sugerencia[] => {
  const buscado = normalizar(texto);
  if (!buscado) return [...sugerencias];
  const palabras = buscado.split(' ');
  const encontradas = sugerencias.filter((sugerencia) => coincide(sugerencia, palabras, sinEspacios(texto)));
  const empieza = ({ label }: Sugerencia) => normalizar(label).startsWith(buscado);
  return [...encontradas.filter(empieza), ...encontradas.filter((sugerencia) => !empieza(sugerencia))];
};

/** La sugerencia que es la misma palabra escrita distinto; nunca una parecida. */
export const sugerenciaIgual = (sugerencias: readonly Sugerencia[], texto: string): Sugerencia | undefined => {
  const buscado = sinEspacios(texto);
  return buscado ? sugerencias.find(({ label }) => sinEspacios(label) === buscado) : undefined;
};

/** Id de cada opción, para que el campo le diga al lector de pantalla cuál está resaltada. */
export const suggestionId = (listId: string, index: number) => `${listId}-${index}`;
