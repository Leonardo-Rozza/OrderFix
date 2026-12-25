import { formatPrecioPro } from '../utils/precioPro';

/**
 * Precio de PRO que se publica en el sitio. Es el único lugar del código con importes: el control de publicación
 * rechaza cualquier otro. Tiene que coincidir con MP_AMOUNT y MP_FOUNDER_* del servidor, que es lo que se cobra;
 * dentro de la app el precio siempre sale del servidor.
 */
export const PRECIO_PUBLICO = { habitual: 24_900, fundador: 14_900, meses: 6, talleres: 20 };

/** Pasa a false cuando se completan los lugares: el sitio queda solo con el precio habitual. */
export const OFERTA_FUNDADOR_VIGENTE: boolean = true;

/** Pasa a true en la misma publicación en la que se activan los cobros. */
export const CONTRATACION_ABIERTA: boolean = false;

export const PRECIO_HABITUAL = formatPrecioPro(PRECIO_PUBLICO.habitual, 'ARS');
export const PRECIO_FUNDADOR = formatPrecioPro(PRECIO_PUBLICO.fundador, 'ARS');

/** Lo que paga hoy un taller que se suscribe. */
export const PRECIO_DE_HOY = OFERTA_FUNDADOR_VIGENTE ? PRECIO_FUNDADOR : PRECIO_HABITUAL;

export const DETALLE_PRECIO = OFERTA_FUNDADOR_VIGENTE
  ? `Precio de fundador los primeros ${PRECIO_PUBLICO.meses} meses. Después, ${PRECIO_HABITUAL} por mes.`
  : 'Se paga mes a mes con Mercado Pago.';

/** El precio completo en una frase, para textos corridos. */
export const PRECIO_EN_TEXTO = OFERTA_FUNDADOR_VIGENTE
  ? `${PRECIO_HABITUAL} por mes. Los primeros ${PRECIO_PUBLICO.talleres} talleres que se suscriban pagan ${PRECIO_FUNDADOR} por mes durante ${PRECIO_PUBLICO.meses} meses.`
  : `${PRECIO_HABITUAL} por mes.`;

export const AVISO_CONTRATACION =
  'Todavía no abrimos la contratación de PRO. Mientras tanto probás todo durante 14 días y después seguís con el plan gratis.';
