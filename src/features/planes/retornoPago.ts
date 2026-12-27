import type { Suscripcion } from '../../types';

/**
 * Qué fue a hacer el titular a Mercado Pago. La respuesta de /suscripcion no distingue un alta de una
 * renovación que vuelve, así que se anota al salir. Es localStorage porque la app de Mercado Pago puede
 * devolverlo en otra pestaña; sin la marca se muestra la confirmación común.
 */
export type MotivoPago = 'alta' | 'reactivacion';

const KEY = 'ofx:motivo-pago';
const MOTIVOS: readonly MotivoPago[] = ['alta', 'reactivacion'];

export const motivoDe = (suscripcion: Suscripcion | undefined): MotivoPago =>
  suscripcion?.plan === 'PRO' && suscripcion.estado === 'ACTIVA' ? 'reactivacion' : 'alta';

export const guardarMotivoPago = (motivo: MotivoPago): void => {
  try { localStorage.setItem(KEY, motivo); } catch { /* sin storage: confirmación común */ }
};

export const leerMotivoPago = (): MotivoPago | null => {
  try {
    const guardado = localStorage.getItem(KEY);
    return MOTIVOS.find((motivo) => motivo === guardado) ?? null;
  } catch { return null; }
};

export const olvidarMotivoPago = (): void => {
  try { localStorage.removeItem(KEY); } catch { /* nada que limpiar */ }
};
