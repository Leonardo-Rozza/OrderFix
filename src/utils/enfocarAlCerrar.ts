import { flushSync } from 'react-dom';

/**
 * Cierra una hoja y lleva el foco a un campo dentro del mismo toque: fuera de él, Safari no muestra el teclado. El campo
 * se busca después de cerrar porque puede haber pasado de botón a campo de texto.
 */
export const enfocarAlCerrar = (cerrar: () => void, id: string) => {
  flushSync(cerrar);
  document.getElementById(id)?.focus();
};
