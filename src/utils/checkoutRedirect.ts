/**
 * El checkout del proveedor de pagos solo se abre si el servidor devolvió un link https válido,
 * o un retorno del mismo origen de la app (seguro aunque el entorno local sea http).
 */
export const isSecureCheckoutUrl = (value: unknown): value is string => {
  if (typeof value !== 'string' || value.trim() !== value || value === '') return false;
  try {
    const url = new URL(value);
    if (url.origin === window.location.origin) return true;
    return url.protocol === 'https:' && url.hostname !== '';
  } catch {
    return false;
  }
};

const navigateTo = (destino: string) => { window.location.href = destino; };

/** Abre el checkout; devuelve false (sin navegar) si el link no es un https válido. */
export const openCheckout = (initPoint: unknown, navigate: (destino: string) => void = navigateTo): boolean => {
  if (!isSecureCheckoutUrl(initPoint)) return false;
  navigate(initPoint);
  return true;
};
