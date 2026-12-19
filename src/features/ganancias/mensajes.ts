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
export const mensajeVariacion = (variacion: number, sujeto: 'total' | 'ganancia'): string => {
  const direccion = direccionVariacion(variacion);
  if (direccion === 'igual') return 'Igual que la inflación';
  const verbo = sujeto === 'total' ? 'Trabajaste' : 'Ganaste';
  return `${verbo} un ${formatPorcentaje(Math.abs(variacion))} ${direccion === 'sube' ? 'más' : 'menos'} que la inflación`;
};

export const mensajeSinComparacion = (motivo: MotivoSinComparacion, mes: string): string => {
  switch (motivo) {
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
