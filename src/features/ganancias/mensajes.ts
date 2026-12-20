import { nombreMes, mesAnterior, mesSiguiente, nombreMesCapitalizado } from './mes';
import type { MotivoSinComparacion } from './types';

const UMBRAL_IGUAL = 0.05;

export const formatPorcentaje = (valor: number): string =>
  `${valor.toLocaleString('es-AR', { maximumFractionDigits: 1 })} %`;

export type DireccionVariacion = 'sube' | 'baja' | 'igual';

export const direccionVariacion = (variacion: number): DireccionVariacion => {
  if (Math.abs(variacion) < UMBRAL_IGUAL) return 'igual';
  return variacion > 0 ? 'sube' : 'baja';
};

/** El cambio contra la inflación dicho con palabras: nunca solo con color o con un signo. */
export const mensajeVariacion = (variacion: number, mesComparado: string): string => {
  const porcentaje = formatPorcentaje(Math.abs(variacion));
  switch (direccionVariacion(variacion)) {
    case 'igual': return 'Igualaste a la inflación';
    case 'sube': return `Le ganaste a la inflación: ${porcentaje} más que ${mesComparado}`;
    case 'baja': return `Quedaste por debajo de la inflación: ${porcentaje} menos que ${mesComparado}`;
  }
};

export const MENSAJE_COMPARACION_RANGO = 'La comparación con el mes anterior y la inflación se ve eligiendo un mes entero.';

export const mensajeSinComparacion = (motivo: MotivoSinComparacion, mes: string): string => {
  switch (motivo) {
    case 'RANGO':
      return MENSAJE_COMPARACION_RANGO;
    case 'MES_EN_CURSO':
      return `${nombreMesCapitalizado(mes)} todavía no terminó. Lo comparamos con la inflación cuando cierre el mes.`;
    case 'SIN_MES_ANTERIOR':
      return `No entregaste reparaciones en ${nombreMes(mesAnterior(mes))}, así que no hay con qué comparar.`;
    case 'INFLACION_PENDIENTE':
      return `Todavía no se publicó la inflación de ${nombreMes(mes)}. Suele salir a mediados de ${nombreMes(mesSiguiente(mes))}.`;
  }
};

export const mensajeFaltaCosto = (faltan: number, reparaciones: number): string => (faltan === 1
  ? `Falta el costo en 1 de ${reparaciones} reparaciones: no está en esta ganancia.`
  : `Falta el costo en ${faltan} de ${reparaciones} reparaciones: no están en esta ganancia.`);

export const repuestosSinCostoTexto = (cantidad: number): string => (cantidad === 1
  ? '1 repuesto sin costo'
  : `${cantidad} repuestos sin costo`);
