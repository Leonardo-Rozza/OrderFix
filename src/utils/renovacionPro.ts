import type { OfertaPro, RenovacionPro, Suscripcion } from '../types';
import { courtesyLabel } from './planStatus';
import { formatPrecioPro } from './precioPro';
import { cancellationMessage, formatCalendarDate, paidAccessLabel } from './subscriptionPresentation';

const importe = (valor: unknown): valor is number => typeof valor === 'number' && Number.isFinite(valor) && valor > 0;

/** La suscripción viva en Mercado Pago: lo que el taller paga de verdad. Null si no hay o no se puede interpretar. */
export const getRenovacionPro = (suscripcion: Suscripcion | undefined): RenovacionPro | null => {
  const renovacion = suscripcion?.renovacion;
  if (!renovacion || typeof renovacion !== 'object'
    || (renovacion.estado !== 'ACTIVA' && renovacion.estado !== 'PAUSADA')
    || !importe(renovacion.precioMensual)
    || typeof renovacion.moneda !== 'string' || !/^[A-Z]{3}$/.test(renovacion.moneda)) return null;
  const cambia = importe(renovacion.precioDespues) && Number.isInteger(renovacion.cobrosPromocionRestantes)
    && renovacion.cobrosPromocionRestantes! >= 0;
  return {
    estado: renovacion.estado,
    precioMensual: renovacion.precioMensual,
    moneda: renovacion.moneda,
    precioDespues: cambia ? renovacion.precioDespues : null,
    cobrosPromocionRestantes: cambia ? renovacion.cobrosPromocionRestantes : null,
  };
};

const esProActivo = (suscripcion: Suscripcion) => suscripcion.plan === 'PRO' && suscripcion.estado === 'ACTIVA';

/** Se puede cancelar siempre que haya algo que cancelar, también en pausa, en la prueba o con el pago rechazado. */
export const puedeCancelar = (suscripcion: Suscripcion): boolean =>
  getRenovacionPro(suscripcion) !== null
  || (esProActivo(suscripcion) && !courtesyLabel(suscripcion) && suscripcion.renovacionCancelada !== true);

/** Con el período pagado en curso y la renovación cancelada, se puede volver a activar sin esperar a que termine. */
export const puedeReactivar = (suscripcion: Suscripcion): boolean =>
  esProActivo(suscripcion) && suscripcion.renovacionCancelada === true && !courtesyLabel(suscripcion)
  && !getRenovacionPro(suscripcion) && paidAccessLabel(suscripcion) !== null;

/** Cuándo y cuánto se cobra al volver a activar. Mercado Pago recién espera a partir del día siguiente. */
export const mensajeReactivar = (suscripcion: Suscripcion, oferta: OfertaPro): string => {
  const precio = formatPrecioPro(oferta.precioMensual, oferta.moneda);
  const hasta = paidAccessLabel(suscripcion);
  if (hasta === formatCalendarDate(hoy())) {
    return `Se te cobran ${precio} hoy y el mes nuevo se suma a lo que ya pagaste.`;
  }
  return `Hoy no se te cobra nada: el próximo cobro es el ${hasta}, de ${precio}. Mercado Pago te pide la tarjeta de nuevo y muestra estos días como «días gratis»: son los que ya pagaste.`;
};

/** «Renovación» mientras haya un período pagado en curso; si no, lo que se cancela es la suscripción. */
export const textoCancelar = (suscripcion: Suscripcion): string =>
  esProActivo(suscripcion) && !courtesyLabel(suscripcion) ? 'Cancelar renovación' : 'Cancelar suscripción';

const hoy = () => {
  const ahora = new Date();
  return `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, '0')}-${String(ahora.getDate()).padStart(2, '0')}`;
};

const proximoCobro = (suscripcion: Suscripcion): string[] => {
  const fecha = formatCalendarDate(suscripcion.proximoCobro);
  return fecha && suscripcion.proximoCobro! >= hoy() ? [`Próximo cobro: ${fecha}.`] : [];
};

const cambioDePrecio = (renovacion: RenovacionPro): string[] => {
  if (renovacion.precioDespues === null || renovacion.cobrosPromocionRestantes === null) return [];
  const despues = formatPrecioPro(renovacion.precioDespues, renovacion.moneda);
  const quedan = renovacion.cobrosPromocionRestantes;
  if (quedan === 0) return [`Desde el próximo cobro pagás ${despues} por mes.`];
  return [`${quedan === 1 ? 'Te queda 1 cobro' : `Te quedan ${quedan} cobros`} a este precio.`, `Después pagás ${despues} por mes.`];
};

/** Qué pasa con la suscripción de Mercado Pago y qué se puede hacer, en frases cortas. */
export const detalleRenovacion = (suscripcion: Suscripcion): string[] => {
  const renovacion = getRenovacionPro(suscripcion);
  if (!renovacion) return [];
  if (renovacion.estado === 'PAUSADA') {
    // La pausa la pone el vendedor: el taller la resuelve cancelando y activando otra, sin depender de Mercado Pago.
    if (esProActivo(suscripcion) && courtesyLabel(suscripcion)) return ['Además tenés una suscripción en pausa en Mercado Pago: no se cobra.'];
    const hasta = esProActivo(suscripcion) ? paidAccessLabel(suscripcion) : null;
    return hasta
      ? ['La renovación está en pausa en Mercado Pago y no se cobra.', `Seguís con PRO hasta el ${hasta}.`, 'Para que no se corte, cancelala y volvé a activarla desde acá.']
      : ['Está en pausa en Mercado Pago y no se cobra.', 'Para volver a PRO, cancelala y contratá de nuevo desde acá.'];
  }
  if (esProActivo(suscripcion)) {
    const cortesia = courtesyLabel(suscripcion)
      ? [`Además tenés una suscripción activa en Mercado Pago de ${formatPrecioPro(renovacion.precioMensual, renovacion.moneda)} por mes.`]
      : [];
    return [...cortesia, ...cambioDePrecio(renovacion), ...proximoCobro(suscripcion)];
  }
  if (suscripcion.cobroRechazado === true) {
    return ['Mercado Pago rechazó el pago, así que PRO todavía no se activó.', 'Revisá el medio de pago en Mercado Pago, o cancelá la suscripción para empezar de nuevo.'];
  }
  if (suscripcion.estado === 'VENCIDA') {
    return ['El último pago no está acreditado, por eso PRO está pausado.', 'Si te parece un error, escribí a soporte.'];
  }
  return ['Estamos esperando que Mercado Pago confirme el pago.', 'PRO se activa solo cuando llegue.'];
};

/** Cuánto dura el precio de la oferta y cuánto sale después; null si no hay promoción. */
export const detalleOferta = (oferta: OfertaPro): string | null => {
  if (!importe(oferta.precioDespues) || !oferta.mesesPromocion) return null;
  const meses = oferta.mesesPromocion === 1 ? '1 mes' : `${oferta.mesesPromocion} meses`;
  return `Precio de fundador durante ${meses}. Después, ${formatPrecioPro(oferta.precioDespues, oferta.moneda)} por mes.`;
};

/** Antes de cancelar: con qué queda el taller, según lo que tenga hoy. */
export const mensajeCancelar = (suscripcion: Suscripcion): string => {
  const inicio = 'Vas a cancelar la suscripción en Mercado Pago.';
  const cortesia = courtesyLabel(suscripcion);
  if (cortesia && esProActivo(suscripcion)) {
    return `${inicio} Seguís con ${cortesia} y no se te cobra nada más. ¿Querés continuar?`;
  }
  if (esProActivo(suscripcion)) return cancellationMessage(suscripcion);
  if (suscripcion.estado === 'TRIAL') {
    const fin = formatCalendarDate(suscripcion.fechaFinTrial);
    return `${inicio} Tu prueba PRO sigue${fin ? ` hasta el ${fin}` : ''} y no se te cobra nada más. ¿Querés continuar?`;
  }
  return `${inicio} El taller queda en el plan gratis, no se te cobra nada más y podés volver a contratar PRO cuando quieras. ¿Querés continuar?`;
};
