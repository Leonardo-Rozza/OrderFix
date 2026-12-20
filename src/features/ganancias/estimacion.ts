import { useCallback, useState } from 'react';

const STORAGE_KEY = 'ordenfix-ganancias-inflacion-estimada';

const leer = (): boolean => {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
};

/** Si el taller eligió estimar la inflación de un mes con la del anterior; se recuerda en este dispositivo. */
export const useInflacionEstimada = (): [boolean, (valor: boolean) => void] => {
  const [estimar, setEstimar] = useState(leer);
  const cambiar = useCallback((valor: boolean) => {
    setEstimar(valor);
    try {
      if (valor) window.localStorage.setItem(STORAGE_KEY, 'true');
      else window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Sin almacenamiento la elección vale solo mientras la pantalla está abierta.
    }
  }, []);
  return [estimar, cambiar];
};
