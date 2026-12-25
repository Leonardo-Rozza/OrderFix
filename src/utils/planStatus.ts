import type { Suscripcion } from '../types';
import { LIMITE_REPARACIONES_FREE } from '../config/planReglas';
import { formatCalendarDate, formatCalendarDay, marginLabel, paidAccessLabel } from './subscriptionPresentation';

/** Una fila de la comparativa. value: texto, true (incluido) o false (no incluido). */
export interface Feature {
  label: string;
  free: string | boolean;
  pro: string | boolean;
}

export const FUNCIONES_CERRADAS = {
  inventario: false,
  cobros: false,
  empleadosMultiples: false,
};

/** Lo que pasa al terminar la prueba: se muestra durante la prueba para que no sorprenda. */
export const FIN_DE_PRUEBA =
  `Al terminar la prueba pasás al plan gratis: ${LIMITE_REPARACIONES_FREE} reparaciones por mes, inventario, cobros, ventas y caja en solo lectura, solo entra el titular.`;

/** Cuántas reparaciones quedan antes de avisar en el alta. */
export const AVISO_CUPO_DESDE = 5;

const SOLO_LECTURA = 'Solo lectura';

/** Una sola línea sobre la prueba PRO: días que quedan y fecha de fin. Null fuera de la prueba. */
export const trialLine = (suscripcion: Suscripcion): string | null => {
  if (suscripcion.estado !== 'TRIAL') return null;
  const dias = suscripcion.diasRestantesPrueba;
  const fin = formatCalendarDay(suscripcion.fechaFinTrial);
  if (typeof dias === 'number' && Number.isFinite(dias)) {
    if (dias <= 0) return 'Hoy es el último día de tu prueba PRO';
    const quedan = dias === 1 ? 'Te queda 1 día' : `Te quedan ${dias} días`;
    return fin ? `${quedan} de prueba PRO · termina el ${fin}` : `${quedan} de prueba PRO`;
  }
  return fin ? `Tu prueba PRO termina el ${fin}` : null;
};

/** "PRO de cortesía hasta 30/06/2027" while a courtesy lasts, else null. */
export const courtesyLabel = (suscripcion: Suscripcion): string | null => {
  const hasta = formatCalendarDate(suscripcion.cortesiaProHasta);
  return hasta ? `PRO de cortesía hasta ${hasta}` : null;
};

/** Cupo mensual del plan gratis, que también rige con PRO vencido: null si no aplica o si todavía sobra. */
export const quotaWarning = (suscripcion: Suscripcion | undefined): { restantes: number; agotada: boolean } | null => {
  if (!suscripcion || suscripcion.estado === 'TRIAL') return null;
  const limite = suscripcion.limiteReparacionesMes;
  if (limite === null || limite === undefined) return null;
  const restantes = Math.max(0, limite - suscripcion.reparacionesEsteMes);
  return restantes <= AVISO_CUPO_DESDE ? { restantes, agotada: restantes === 0 } : null;
};

export const buildFeatures = (suscripcion: Suscripcion): Feature[] => {
  const funciones = suscripcion.funciones ?? FUNCIONES_CERRADAS;
  const freeActual = suscripcion.plan === 'FREE';
  const proActual = suscripcion.plan === 'PRO';
  const suspendida = suscripcion.estado === 'VENCIDA' || suscripcion.estado === 'CANCELADA';
  const lectura = suscripcion.soloLectura === true;

  // During the trial the free card shows the plan as it will be afterwards, not what the trial grants.
  const trial = suscripcion.estado === 'TRIAL';

  const reparacionesFree: string | boolean = trial
    ? `${LIMITE_REPARACIONES_FREE} por mes`
    : freeActual
    ? suspendida
      ? false
      : suscripcion.limiteReparacionesMes === null
        ? 'Ilimitadas'
        : `${suscripcion.limiteReparacionesMes} por mes`
    : 'Límite mensual';
  const reparacionesPro: string | boolean = proActual && suspendida ? false : 'Ilimitadas';

  // En el plan gratis (o con PRO pausado) inventario, cobros, ventas y caja se ven pero no se modifican.
  const freeConLectura = (activo: boolean): string | boolean => (trial ? SOLO_LECTURA : freeActual && !suspendida && activo ? true : lectura ? SOLO_LECTURA : false);

  return [
    { label: 'Reparaciones por mes', free: reparacionesFree, pro: reparacionesPro },
    { label: 'Clientes, equipos y repuestos', free: true, pro: true },
    { label: 'Tablero por estado', free: true, pro: true },
    { label: 'Presupuestos', free: true, pro: true },
    { label: 'Dashboard', free: true, pro: true },
    { label: 'Seguimiento público + WhatsApp', free: true, pro: true },
    {
      label: 'Inventario con stock',
      free: freeConLectura(funciones.inventario),
      pro: proActual ? (suspendida ? (lectura ? SOLO_LECTURA : false) : funciones.inventario) : true,
    },
    {
      label: 'Cobros manuales, datos para cobrar y resumen digital',
      free: freeConLectura(funciones.cobros),
      pro: proActual ? (suspendida ? (lectura ? SOLO_LECTURA : false) : funciones.cobros) : true,
    },
    {
      label: 'Ventas de mostrador, salidas y cierre de caja',
      free: freeConLectura(funciones.ventas === true),
      pro: proActual && suspendida ? (lectura ? SOLO_LECTURA : false) : true,
    },
    {
      label: 'Empleados',
      free: !trial && freeActual && !suspendida && funciones.empleadosMultiples ? 'Varios' : '1',
      pro: proActual && (suspendida || !funciones.empleadosMultiples) ? false : 'Varios',
    },
  ];
};

export const getStatus = (suscripcion: Suscripcion) => {
  const funciones = suscripcion.funciones ?? FUNCIONES_CERRADAS;
  const extras = [
    funciones.inventario ? 'inventario' : null,
    funciones.cobros ? 'cobros manuales' : null,
    funciones.ventas ? 'ventas y caja' : null,
    funciones.empleadosMultiples ? 'varios empleados' : null,
  ].filter((item): item is string => item !== null);
  const capacidad =
    suscripcion.limiteReparacionesMes === null
      ? 'Reparaciones ilimitadas'
      : `${suscripcion.limiteReparacionesMes} reparaciones por mes`;
  const detalleCapacidad = `${capacidad}${extras.length > 0 ? ` · ${extras.join(', ')}` : ''}.`;

  if (suscripcion.estado === 'TRIAL') {
    const linea = trialLine(suscripcion);
    return {
      title: 'Prueba PRO activa',
      detail: `${linea ? `${linea}. ` : ''}${detalleCapacidad} ${FIN_DE_PRUEBA}`,
      className: 'border-primary/35 bg-primary-soft text-primary-soft-fg',
    };
  }

  const cortesia = courtesyLabel(suscripcion);
  if (cortesia && suscripcion.plan === 'PRO' && suscripcion.estado === 'ACTIVA') {
    return {
      title: cortesia,
      detail: detalleCapacidad,
      className: 'border-success/35 bg-success-soft text-success',
    };
  }

  if (suscripcion.plan === 'PRO' && suscripcion.estado === 'ACTIVA') {
    const hasta = paidAccessLabel(suscripcion);
    const margen = marginLabel(suscripcion);
    if (margen && suscripcion.cobroRechazado === true) {
      return {
        title: 'No pudimos cobrar tu PRO',
        detail: `Mercado Pago rechazó el último cobro. El taller sigue con PRO hasta el ${margen}. Hay que revisar el medio de pago en Mercado Pago: el cobro se vuelve a intentar solo.`,
        className: 'border-warning/40 bg-warning-soft text-warning',
      };
    }
    if (margen) {
      return {
        title: 'Plan PRO activo',
        detail: `Estamos esperando la confirmación del pago de este mes. El taller sigue con PRO hasta el ${margen}.`,
        className: 'border-success/35 bg-success-soft text-success',
      };
    }
    return {
      title: 'Plan PRO activo',
      detail: suscripcion.renovacionCancelada === true
        ? `${detalleCapacidad} Renovación cancelada.${hasta ? ` Seguís con PRO hasta el ${hasta}.` : ' Seguís con PRO hasta el final del período que ya pagaste.'}`
        : detalleCapacidad,
      className: 'border-success/35 bg-success-soft text-success',
    };
  }

  if (suscripcion.estado === 'VENCIDA' || suscripcion.estado === 'CANCELADA') {
    const estado = suscripcion.estado === 'VENCIDA' ? 'vencido' : 'cancelado';
    return {
      title: `Plan ${suscripcion.plan === 'FREE' ? 'gratis' : 'PRO'} ${estado}`,
      detail: `Las funciones PRO están pausadas${suscripcion.limiteReparacionesMes === null ? '' : `. Podés seguir cargando hasta ${suscripcion.limiteReparacionesMes} reparaciones por mes`}. Abajo ves qué podés hacer.`,
      className: 'border-warning/40 bg-warning-soft text-warning',
    };
  }

  const limite = suscripcion.limiteReparacionesMes;
  return {
    title: 'Plan gratis activo',
    detail:
      limite === null
        ? detalleCapacidad
        : 'Inventario, cobros, ventas y caja quedan en solo lectura.',
    className: 'border-border bg-surface text-text',
  };
};
