import { normalizar, type Sugerencia } from '../../utils/sugerencias';
import { CELULARES } from './modelos/celulares';
import { CONSOLAS } from './modelos/consolas';
import { PC_ESCRITORIO } from './modelos/escritorio';
import { JOYSTICKS } from './modelos/joysticks';
import { MONITORES } from './modelos/monitores';
import { NOTEBOOKS } from './modelos/notebooks';
import { TABLETS } from './modelos/tablets';
import { TELEVISORES } from './modelos/televisores';
import type { ModelosPorMarca } from './modelos/tipos';
import type { TipoEquipo } from './types';

/**
 * Marcas y modelos que se sugieren al cargar un equipo. Son ayudas, nunca un límite: siempre se puede escribir otro.
 * Las marcas van de la más habitual a la menos. El orden de los modelos cambia según cómo se buscan: en celulares, tablets
 * y consolas, del más nuevo al más viejo dentro de cada familia; en TV, por pulgadas. Una marca sin modelos se sugiere igual.
 * De dónde salió cada lista: `odd/tasks/brand-model-catalog.md`.
 */
export const CATALOGO: Readonly<Record<Exclude<TipoEquipo, 'OTRO'>, ModelosPorMarca>> = {
  CELULAR: CELULARES,
  TABLET: TABLETS,
  NOTEBOOK: NOTEBOOKS,
  CONSOLA: CONSOLAS,
  JOYSTICK: JOYSTICKS,
  PC_ESCRITORIO,
  MONITOR: MONITORES,
  TV: TELEVISORES,
};

/** Nombres con los que se conoce a una marca aunque no sean la marca. */
const OTROS_NOMBRES: Readonly<Record<string, readonly string[]>> = {
  Apple: ['iPhone', 'iPad', 'MacBook', 'iMac'],
  Xiaomi: ['Redmi', 'Poco'],
  Sony: ['PlayStation', 'PS5', 'PS4', 'PS3'],
  Microsoft: ['Xbox', 'Surface'],
  Nintendo: ['Switch', 'Wii'],
  Valve: ['Steam Deck'],
  Google: ['Pixel'],
};

const listasDe = (tipo: TipoEquipo): ModelosPorMarca[] => (tipo === 'OTRO' ? Object.values(CATALOGO) : [CATALOGO[tipo]]);

const sinRepetir = (nombres: string[]) => [...new Set(nombres)];

/** Marcas habituales del tipo; sin clasificar, las de todos los tipos. */
export const marcasSugeridas = (tipo: TipoEquipo): Sugerencia[] =>
  sinRepetir(listasDe(tipo).flatMap((lista) => Object.keys(lista)))
    .map((label) => ({ label, buscar: OTROS_NOMBRES[label] }));

/** Modelos habituales de la marca, esté escrita como esté. Vacío si no hay lista para ella. */
export const modelosSugeridos = (tipo: TipoEquipo, marca: string): Sugerencia[] => {
  const buscada = normalizar(marca);
  if (!buscada) return [];
  return sinRepetir(listasDe(tipo).flatMap((lista) =>
    Object.entries(lista).filter(([nombre]) => normalizar(nombre) === buscada).flatMap(([, modelos]) => modelos)))
    .map((label) => (label.startsWith('PlayStation ')
      ? { label, buscar: [label.replace('PlayStation ', 'PS')] }
      : { label }));
};
