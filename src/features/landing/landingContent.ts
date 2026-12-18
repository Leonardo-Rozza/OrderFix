import { LIMITE_REPARACIONES_FREE } from '../../config/planReglas';

/** Landing copy (es-AR). Every claim maps to a feature that exists in the app or the API. */

export const HEADLINE = 'Gestioná tu taller de reparaciones, de la recepción a la entrega.';
export const SUBHEAD = 'Órdenes, clientes, presupuestos y cobros en un solo lugar. Tu cliente sigue su equipo desde un link.';
export const TRIAL_NOTE = '14 días de prueba, sin tarjeta.';

export interface Feature {
  title: string;
  text: string;
  pro?: boolean;
}

export const FEATURES: Feature[] = [
  { title: 'Órdenes de reparación', text: 'Cada equipo con su estado, desde que entra hasta que se entrega. Mirá todo el taller en un tablero.' },
  { title: 'Clientes y equipos', text: 'La ficha de cada cliente con sus equipos y sus reparaciones, siempre a mano.' },
  { title: 'Presupuestos', text: 'Armá el presupuesto y tu cliente lo aprueba o lo rechaza online, sin llamadas de ida y vuelta.' },
  { title: 'Seguimiento online', text: 'Tu cliente ve en qué estado está su equipo desde un link, sin crear una cuenta. Podés avisarle por WhatsApp.' },
  { title: 'Cobros y caja', text: 'Registrá los cobros de cada reparación y mirá la caja del taller.', pro: true },
  { title: 'Inventario de repuestos', text: 'Controlá el stock de tus repuestos.', pro: true },
  { title: 'Exportá a Excel', text: 'Descargá el reporte de tu taller en Excel, del mes o completo.' },
];

export interface Step {
  title: string;
  text: string;
}

export const STEPS: Step[] = [
  { title: 'Cargá el equipo', text: 'Registrá al cliente, su equipo y qué le pasa. La orden queda creada con su código.' },
  { title: 'Reparalo y avisá', text: 'Cambiá el estado a medida que avanzás. Tu cliente lo ve en su link y podés avisarle por WhatsApp.' },
  { title: 'Entregá', text: 'Cuando el equipo se retira, marcá la reparación como entregada.' },
];

export interface Plan {
  name: string;
  price: string;
  items: string[];
}

export const PLAN_FREE: Plan = {
  name: 'Plan gratis',
  price: 'Gratis',
  items: [
    `Hasta ${LIMITE_REPARACIONES_FREE} reparaciones por mes`,
    '1 usuario',
    'Clientes, equipos y presupuestos',
    'Seguimiento online para tu cliente',
    'Inventario y cobros en solo lectura',
  ],
};

export const PLAN_PRO: Plan = {
  name: 'PRO',
  price: 'Precio en la app',
  items: [
    'Reparaciones ilimitadas',
    'Varios empleados',
    'Inventario con stock',
    'Cobros manuales y resumen digital',
  ],
};

export const TRIAL_TEXT = 'Probá PRO 14 días, sin tarjeta. Al terminar, tu taller pasa al plan gratis.';

export interface Faq {
  question: string;
  answer: string;
}

export const FAQS: Faq[] = [
  { question: '¿Necesito tarjeta para probar?', answer: 'No. Creás tu cuenta y tenés 14 días de prueba sin cargar ninguna tarjeta.' },
  {
    question: '¿Qué pasa cuando termina la prueba?',
    answer: `Tu taller pasa al plan gratis: hasta ${LIMITE_REPARACIONES_FREE} reparaciones por mes, un solo usuario, e inventario y cobros en solo lectura. Para seguir con todo, activás PRO cuando quieras.`,
  },
  { question: '¿Mis clientes necesitan una cuenta para ver el seguimiento?', answer: 'No. Reciben un link y ven el estado de su equipo, sin registrarse.' },
  { question: '¿Puedo exportar mis datos?', answer: 'Sí. El titular del taller descarga un reporte en Excel, confirmando su contraseña.' },
  { question: '¿Funciona en el celular?', answer: 'Sí. Se usa desde el navegador del celular, la tablet o la compu, sin instalar nada.' },
];
