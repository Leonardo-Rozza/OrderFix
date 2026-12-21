import { CAPTURES, type Capture } from '../public-site/captures';

export interface Stage {
  title: string;
  color: string;
  text: string;
  capture: Capture;
}

export const STAGES: Stage[] = [
  {
    title: 'Ingreso',
    color: 'var(--st-ingresado)',
    text: 'Cargás al cliente, el equipo y la falla, con las condiciones en que llegó. Le pasás el link de seguimiento y ya puede ver que su equipo ingresó.',
    capture: CAPTURES.mLista,
  },
  {
    title: 'Diagnóstico',
    color: 'var(--st-diagnostico)',
    text: 'Lo revisás y cargás los repuestos que hacen falta, con su costo. El cliente ve «En revisión» en su link.',
    capture: CAPTURES.detalle,
  },
  {
    title: 'Aprobación',
    color: 'var(--st-presupuestado)',
    text: 'Armás el presupuesto y el cliente lo aprueba o lo rechaza desde el mismo link, sin crear una cuenta.',
    capture: CAPTURES.mSeguimiento,
  },
  {
    title: 'En trabajo',
    color: 'var(--st-proceso)',
    text: 'Movés la orden por el tablero. Si falta un repuesto queda como «Esperando repuesto», y el cliente lo ve.',
    capture: CAPTURES.etapas,
  },
  {
    title: 'Listo',
    color: 'var(--st-completado)',
    text: 'En «Por avisar» tenés a quién escribirle por WhatsApp. Cuando retira, marcás la entrega y, con PRO, registrás el cobro.',
    capture: CAPTURES.cobros,
  },
];
