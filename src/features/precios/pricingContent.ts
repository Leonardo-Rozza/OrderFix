import { LIMITE_REPARACIONES_FREE } from '../../config/planReglas';

/** Plan copy (es-AR), taken from the app's rules. No amounts: the price is only shown inside the app. */

export const PRICE_NOTE = 'El precio se ve en la app antes de pagar.';

export const MIN_DEVICES = 5;
export const MAX_DEVICES = 80;
export const DEFAULT_DEVICES = 18;

export type PlanKey = 'free' | 'pro';

export const recommendedPlan = (devices: number): PlanKey => (devices > LIMITE_REPARACIONES_FREE ? 'pro' : 'free');

export const ANNOUNCEMENTS: Record<PlanKey, string> = {
  free: 'Con esa cantidad te alcanza el plan gratis.',
  pro: 'Con esa cantidad necesitás PRO.',
};

export const PLAN_SUMMARIES: { key: PlanKey; name: string; price: string; text: string }[] = [
  {
    key: 'free',
    name: 'Plan gratis',
    price: 'Sin costo',
    text: `Hasta ${LIMITE_REPARACIONES_FREE} reparaciones por mes, para un taller que atiende solo el titular.`,
  },
  {
    key: 'pro',
    name: 'PRO',
    price: PRICE_NOTE,
    text: 'Reparaciones sin límite, empleados, inventario con stock, ventas de mostrador, registro de cobros y salidas, y cierre de caja.',
  },
];

export const COMPARISON: [feature: string, free: string, pro: string][] = [
  ['Reparaciones por mes', `Hasta ${LIMITE_REPARACIONES_FREE}`, 'Sin límite'],
  ['Usuarios', 'Solo el titular', 'Titular y empleados'],
  ['Clientes, equipos y repuestos', 'Sí', 'Sí'],
  ['Inicio y tablero por etapas', 'Sí', 'Sí'],
  ['Presupuestos', 'Sí', 'Sí'],
  ['Seguimiento para tu cliente y avisos por WhatsApp', 'Sí', 'Sí'],
  ['Ganancias y comparación con la inflación', 'Sí', 'Sí'],
  ['Inventario con stock', 'Solo lectura', 'Sí'],
  ['Cobros, datos para cobrar y resumen digital', 'Solo lectura', 'Sí'],
  ['Ventas de mostrador, salidas y cierre de caja', 'Solo lectura', 'Sí'],
  ['Respaldo ZIP y reporte Excel', 'Sí', 'Sí'],
];

export const BILLING_QUESTIONS = [
  {
    question: '¿Quién puede suscribirse?',
    answer: 'El titular del taller, con su email verificado, desde la pantalla Plan. Es una suscripción mensual que se paga con Mercado Pago.',
  },
  { question: '¿Cuánto sale PRO?', answer: PRICE_NOTE },
  {
    question: '¿Cómo cancelo?',
    answer: 'Desde la pantalla Plan, con «Cancelar renovación». Seguís con PRO hasta el final del período que ya pagaste y no se te vuelve a cobrar.',
  },
  {
    question: `¿Qué pasa si llego a las ${LIMITE_REPARACIONES_FREE} en el plan gratis?`,
    answer: 'No podés cargar más reparaciones ese mes. Las que ya cargaste siguen ahí; para seguir cargando activás PRO.',
  },
  {
    question: '¿Pierdo algo si vuelvo al plan gratis?',
    answer: 'Lo que cargaste se sigue viendo. Inventario, cobros, ventas y caja quedan en solo lectura, y los empleados vuelven a entrar cuando activás PRO.',
  },
];
