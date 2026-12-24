/**
 * Cuentas del dólar y del precio sugerido. Todo se hace con enteros (centavos y centésimas de punto):
 * 0,1 + 0,2 o 1000 × 1,1 no dan lo esperado en punto flotante y acá el redondeo importa.
 * Son las mismas reglas del backend (HALF_UP a centavos; techo al próximo $ 100).
 */

const aEntero = (valor: number, decimales: number) => Math.round(valor * 10 ** decimales);

const numeros = new Intl.NumberFormat('es-AR');
const numerosConCentavos = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const conCentavos = (valor: number) => Math.round(valor * 100) % 100 !== 0;
const numero = (valor: number) => (conCentavos(valor) ? numerosConCentavos : numeros).format(valor);

/** Dólares a pesos con el valor del dólar en uso, a centavos y redondeando medio hacia arriba. */
export const dolaresAPesos = (usd: number, valorDolar: number): number => {
  const centavosUsd = aEntero(usd, 2);
  const valor = aEntero(valorDolar, 4);
  // centavos de dólar × valor (en diezmilésimos) = centavos de peso × 10.000
  return Math.floor((centavosUsd * valor + 5_000) / 10_000) / 100;
};

const esMonto = (valor: number | null | undefined): valor is number =>
  typeof valor === 'number' && Number.isFinite(valor);

/**
 * Costo en pesos × (1 + recargo / 100), subido al próximo múltiplo de $ 100.
 * null si no hay costo (cero o menos) o todavía no se definió el recargo.
 */
export const precioSugerido = (
  costo: number | null | undefined,
  recargo: number | null | undefined,
): number | null => {
  if (!esMonto(costo) || costo <= 0 || !esMonto(recargo) || recargo < 0) return null;
  const centavos = aEntero(costo, 2);
  const factor = 10_000 + aEntero(recargo, 2);
  // centavos × factor / 10.000 = centavos de peso; un escalón de $ 100 son 10.000 centavos.
  const producto = centavos * factor;
  const resto = producto % 100_000_000;
  const escalones = (producto - resto) / 100_000_000 + (resto > 0 ? 1 : 0);
  return escalones * 100;
};

export const formatPesos = (valor: number): string => `$\u00a0${numero(valor)}`;

export const formatUsd = (valor: number): string => `US$\u00a0${numero(valor)}`;

/** "2026-12-18" → "18/12". */
export const fechaCorta = (fecha: string): string => {
  const [, mes, dia] = fecha.split('-');
  return mes && dia ? `${dia}/${mes}` : fecha;
};

/** "US$ 20 × $ 1.649,18 = $ 32.983,60. Dólar del 18/12." */
export const textoConversion = (usd: number, dolar: { valor: number; fecha: string }): string =>
  `${formatUsd(usd)} × $\u00a0${numerosConCentavos.format(dolar.valor)} = ${formatPesos(dolaresAPesos(usd, dolar.valor))}. Dólar del ${fechaCorta(dolar.fecha)}.`;

const porcentajes = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 });

/** "10 %": cuánto cambia un precio, sin signo. null si antes no había precio. */
export const cuantoCambia = (antes: number, despues: number): string | null =>
  antes > 0 ? `${porcentajes.format(Math.abs((despues / antes - 1) * 100))}\u00a0%` : null;

/** Lo que propone un costo nuevo; solo sirve si sube: el sugerido nunca baja un precio. */
export const precioQueSube = (
  precio: number, costo: { valor: number | ''; moneda: 'ARS' | 'USD' }, dolar: { valor: number } | null, recargo: number | null | undefined,
): number | null => {
  const enPesos = costo.valor === '' ? null : costo.moneda === 'USD' ? (dolar && dolaresAPesos(costo.valor, dolar.valor)) : costo.valor;
  const sugerido = precioSugerido(enPesos, recargo);
  return sugerido !== null && sugerido > precio ? sugerido : null;
};
