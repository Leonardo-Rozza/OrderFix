import { useCallback, useState } from 'react';

const STORAGE_KEY = 'ordenfix-precio-con-costo';

const leer = () => {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'si';
  } catch {
    return false;
  }
};

/**
 * Si al cambiar un costo cambia también el precio de venta. Se contesta una vez y vale para los artículos que siguen,
 * al sumar stock y al cargar un Excel; se recuerda en este dispositivo.
 */
export const usePrecioConCosto = (): [boolean, (cambiar: boolean) => void] => {
  const [cambiar, setCambiar] = useState(leer);
  const elegir = useCallback((valor: boolean) => {
    setCambiar(valor);
    try {
      window.localStorage.setItem(STORAGE_KEY, valor ? 'si' : 'no');
    } catch {
      // Sin almacenamiento vale mientras la pantalla está abierta.
    }
  }, []);
  return [cambiar, elegir];
};
