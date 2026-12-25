import { LIMITE_REPARACIONES_FREE } from '../../config/planReglas';
import { AVISO_CONTRATACION, CONTRATACION_ABIERTA, PRECIO_EN_TEXTO } from '../../config/precioPublico';

/** Landing copy (es-AR). Every claim maps to a feature that exists in the app or the API. */

export const HEADLINE = 'Gestioná tu taller de reparaciones, de la recepción a la entrega.';
export const SUBHEAD = 'Órdenes, presupuestos, ventas, cobros y el estado de cada equipo en un solo lugar, con un link para que tu cliente siga el suyo.';
export const TRIAL_NOTE = '14 días de prueba, sin tarjeta.';

export const EXCEL_SHEETS = ['Clientes', 'Órdenes', 'Cobros', 'Presupuestos', 'Salidas'];

export interface Faq {
  question: string;
  answer: string;
}

export const FAQS: Faq[] = [
  { question: '¿Necesito tarjeta para probar?', answer: 'No. Creás tu cuenta y tenés 14 días de prueba sin cargar ninguna tarjeta.' },
  {
    question: '¿Qué pasa cuando termina la prueba?',
    answer: `Tu taller pasa al plan gratis: hasta ${LIMITE_REPARACIONES_FREE} reparaciones por mes, solo entra el titular, e inventario, cobros, ventas y caja quedan en solo lectura. Para seguir con todo, activás PRO cuando quieras.`,
  },
  { question: '¿Cuánto sale PRO?', answer: `${PRECIO_EN_TEXTO}${CONTRATACION_ABIERTA ? '' : ` ${AVISO_CONTRATACION}`}` },
  { question: '¿Mis clientes necesitan una cuenta para ver el seguimiento?', answer: 'No. Les pasás un link y ven el estado de su equipo sin registrarse.' },
  {
    question: '¿Puedo llevarme mis datos?',
    answer: 'Sí. El titular del taller puede descargar un respaldo ZIP con la información del taller y un reporte en Excel con clientes, órdenes, cobros, presupuestos y salidas. Para cada descarga confirma que es él.',
  },
  {
    question: '¿Mis empleados ven las ganancias?',
    answer: 'No. Las ganancias y los importes del Inicio los ven solo los administradores. Los empleados ven el precio de cada reparación, y la caja del día solo si el titular la habilita.',
  },
  { question: '¿Funciona en el celular?', answer: 'Sí. Se usa desde el navegador del celular, la tablet o la compu, sin instalar nada.' },
];
