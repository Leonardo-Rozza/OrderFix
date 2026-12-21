import { CAPTURES, type Capture } from '../public-site/captures';

export interface Stage {
  title: string;
  color: string;
  text: string;
  /** The same repair at this stage: the shop's screen and the customer's tracking page. */
  shop: Capture;
  client: Capture;
}

export const STAGES: Stage[] = [
  {
    title: 'Ingreso',
    color: 'var(--st-ingresado)',
    text: 'Cargás al cliente, el equipo y la falla, con las condiciones en que llegó. Le pasás el link y ya ve que su equipo ingresó.',
    shop: CAPTURES.tallerIngreso,
    client: CAPTURES.clienteIngreso,
  },
  {
    title: 'Diagnóstico',
    color: 'var(--st-diagnostico)',
    text: 'Pasás la orden a En diagnóstico. Tu cliente ve que lo estás revisando, sin tener que llamarte.',
    shop: CAPTURES.tallerDiagnostico,
    client: CAPTURES.clienteDiagnostico,
  },
  {
    title: 'Aprobación',
    color: 'var(--st-presupuestado)',
    text: 'Le mandás el presupuesto y tu cliente lo aprueba o lo rechaza desde el mismo link, sin crear una cuenta.',
    shop: CAPTURES.tallerAprobacion,
    client: CAPTURES.clienteAprobacion,
  },
  {
    title: 'En trabajo',
    color: 'var(--st-proceso)',
    text: 'Cargás el repuesto y ves cuánto te cuesta y cuánto vas a ganar. Tu cliente ve que la reparación está en curso.',
    shop: CAPTURES.tallerTrabajo,
    client: CAPTURES.clienteTrabajo,
  },
  {
    title: 'Listo',
    color: 'var(--st-completado)',
    text: 'Tu cliente ve que ya puede retirarlo. Cuando pasa a buscarlo marcás la entrega y, con PRO, registrás el cobro.',
    shop: CAPTURES.tallerListo,
    client: CAPTURES.clienteListo,
  },
];
