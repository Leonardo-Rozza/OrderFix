import { useCallback, useState } from 'react';

const STORAGE_KEY = 'ordenfix-reporte-demora';
export const DEMORAS = [3, 7, 15, 30] as const;
const DEMORA_INICIAL = 7;

const leer = (): number => {
  try {
    const guardada = Number(window.localStorage.getItem(STORAGE_KEY));
    return DEMORAS.find((dias) => dias === guardada) ?? DEMORA_INICIAL;
  } catch {
    return DEMORA_INICIAL;
  }
};

/** Cuántos días tarda el proveedor; se recuerda en este dispositivo. */
export const useDemoraProveedor = (): [number, (dias: number) => void] => {
  const [demora, setDemora] = useState(leer);
  const cambiar = useCallback((dias: number) => {
    setDemora(dias);
    try {
      window.localStorage.setItem(STORAGE_KEY, String(dias));
    } catch {
      // Sin almacenamiento vale mientras la pantalla está abierta.
    }
  }, []);
  return [demora, cambiar];
};
