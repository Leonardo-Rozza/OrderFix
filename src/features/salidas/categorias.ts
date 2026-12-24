import type { CategoriaSalida } from './types';

interface Categoria {
  key: CategoriaSalida;
  label: string;
  /** Un empleado no registra sueldos ni retiros. */
  soloTitular?: boolean;
}

export const CATEGORIAS: readonly Categoria[] = [
  { key: 'MERCADERIA', label: 'Mercadería y repuestos' },
  { key: 'ENVIOS', label: 'Envíos' },
  { key: 'SERVICIOS', label: 'Alquiler, servicios e impuestos' },
  { key: 'SUELDOS', label: 'Sueldos y adelantos', soloTitular: true },
  { key: 'RETIRO', label: 'Retiro del titular', soloTitular: true },
  { key: 'OTRO', label: 'Otro gasto' },
];

export const categoriaLabel = (categoria: CategoriaSalida): string => CATEGORIAS.find(({ key }) => key === categoria)?.label ?? categoria;
export const esCategoria = (valor: string | null): valor is CategoriaSalida => CATEGORIAS.some(({ key }) => key === valor);
