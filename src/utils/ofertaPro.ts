import type { OfertaPro, Suscripcion } from '../types';

/** La ausencia de oferta en un backend anterior no habilita contratación. */
export const getOfertaPro = (suscripcion: Suscripcion | undefined): OfertaPro | null => {
  const oferta = suscripcion?.ofertaPro;
  if (!oferta || typeof oferta !== 'object'
    || typeof oferta.precioMensual !== 'number'
    || !Number.isFinite(oferta.precioMensual) || oferta.precioMensual <= 0
    || typeof oferta.moneda !== 'string' || !/^[A-Z]{3}$/.test(oferta.moneda)
    || typeof oferta.contratacionDisponible !== 'boolean') {
    return null;
  }
  // Una promoción a medias no se muestra: el servicio decide el importe del checkout, no esta pantalla.
  const promocion = typeof oferta.precioDespues === 'number' && Number.isFinite(oferta.precioDespues)
    && oferta.precioDespues > oferta.precioMensual
    && Number.isInteger(oferta.mesesPromocion) && oferta.mesesPromocion! > 0;
  return {
    precioMensual: oferta.precioMensual,
    moneda: oferta.moneda,
    contratacionDisponible: oferta.contratacionDisponible,
    ...(promocion ? { precioDespues: oferta.precioDespues, mesesPromocion: oferta.mesesPromocion } : {}),
  };
};
