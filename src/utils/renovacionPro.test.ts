import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RenovacionPro, Suscripcion } from '../types';
import { detalleOferta, detalleRenovacion, getRenovacionPro, mensajeCancelar, puedeCancelar } from './renovacionPro';

const pro: Suscripcion = {
  plan: 'PRO', estado: 'ACTIVA', fechaInicio: null, fechaFinTrial: null, proximoCobro: '2027-01-24',
  reparacionesEsteMes: 0, limiteReparacionesMes: null,
  funciones: { inventario: true, cobros: true, empleadosMultiples: true },
};
const activa: RenovacionPro = {
  estado: 'ACTIVA', precioMensual: 24900, moneda: 'ARS', precioDespues: null, cobrosPromocionRestantes: null,
};
const fundador: RenovacionPro = { ...activa, precioMensual: 14900, precioDespues: 24900, cobrosPromocionRestantes: 4 };
const texto = (lineas: string[]) => lineas.join(' ').replace(/\u00A0/g, ' ');

beforeEach(() => { vi.useFakeTimers({ now: new Date('2026-12-25T12:00:00-03:00') }); });
afterEach(() => vi.useRealTimers());

describe('getRenovacionPro', () => {
  it('acepta una renovación completa y descarta la que no se puede interpretar', () => {
    expect(getRenovacionPro({ ...pro, renovacion: fundador })).toEqual(fundador);
    for (const rota of [undefined, null, {}, { ...activa, precioMensual: 0 }, { ...activa, moneda: '$' }, { ...activa, estado: 'OTRA' }]) {
      expect(getRenovacionPro({ ...pro, renovacion: rota as RenovacionPro })).toBeNull();
    }
  });

  it('un precio posterior incompleto no inventa una promoción', () => {
    const rara = { ...fundador, cobrosPromocionRestantes: null };
    expect(getRenovacionPro({ ...pro, renovacion: rara })).toEqual({ ...rara, precioDespues: null });
  });
});

describe('puedeCancelar', () => {
  it('siempre que Mercado Pago tenga una suscripción viva, sin importar el plan de hoy', () => {
    for (const estado of ['TRIAL', 'ACTIVA', 'VENCIDA'] as const) {
      expect(puedeCancelar({ ...pro, plan: 'FREE', estado, renovacion: activa })).toBe(true);
    }
    expect(puedeCancelar({ ...pro, estado: 'VENCIDA', renovacion: { ...activa, estado: 'PAUSADA' } })).toBe(true);
    expect(puedeCancelar({ ...pro, cortesiaProHasta: '2027-06-30', renovacion: activa })).toBe(true);
  });

  it('no la ofrece cuando no hay nada que cancelar', () => {
    expect(puedeCancelar({ ...pro, plan: 'FREE', renovacion: null })).toBe(false);
    expect(puedeCancelar({ ...pro, renovacionCancelada: true, renovacion: null })).toBe(false);
    expect(puedeCancelar({ ...pro, cortesiaProHasta: '2027-06-30', renovacion: null })).toBe(false);
  });

  it('con un backend anterior conserva la regla de PRO activo', () => {
    expect(puedeCancelar(pro)).toBe(true);
  });
});

describe('detalleRenovacion', () => {
  it('dice cuántos cobros quedan al precio de fundador, cuánto se paga después y cuándo es el próximo', () => {
    expect(texto(detalleRenovacion({ ...pro, renovacion: fundador }))).toBe(
      'Te quedan 4 cobros a este precio. Después pagás $ 24.900 por mes. Próximo cobro: 24/01/2027.');
    expect(texto(detalleRenovacion({ ...pro, renovacion: { ...fundador, cobrosPromocionRestantes: 1 } }))).toContain('Te queda 1 cobro a este precio.');
    expect(texto(detalleRenovacion({ ...pro, renovacion: { ...fundador, cobrosPromocionRestantes: 0 } }))).toBe(
      'Desde el próximo cobro pagás $ 24.900 por mes. Próximo cobro: 24/01/2027.');
  });

  it('sin promoción solo dice la fecha, y no muestra una que ya pasó', () => {
    expect(detalleRenovacion({ ...pro, renovacion: activa })).toEqual(['Próximo cobro: 24/01/2027.']);
    expect(detalleRenovacion({ ...pro, proximoCobro: '2026-12-20', renovacion: activa })).toEqual([]);
    expect(detalleRenovacion({ ...pro, proximoCobro: null, renovacion: activa })).toEqual([]);
  });

  it('en pausa dice hasta cuándo sigue PRO y cómo retomarla sin salir de OrdenFix', () => {
    const pausada = { ...pro, accesoProHasta: '2027-01-24T15:00:00Z', renovacion: { ...activa, estado: 'PAUSADA' as const } };
    expect(texto(detalleRenovacion(pausada))).toBe(
      'La renovación está en pausa en Mercado Pago y no se cobra. Seguís con PRO hasta el 24/01/2027. Para que no se corte, cancelala y volvé a activarla desde acá.');
    expect(texto(detalleRenovacion({ ...pausada, estado: 'VENCIDA' }))).toBe(
      'Está en pausa en Mercado Pago y no se cobra. Para volver a PRO, cancelala y contratá de nuevo desde acá.');
  });

  it('con el primer pago rechazado dice que nada cambió y qué hacer', () => {
    const detalle = texto(detalleRenovacion({ ...pro, plan: 'FREE', estado: 'TRIAL', cobroRechazado: true, renovacion: activa }));
    expect(detalle).toBe('Mercado Pago rechazó el pago, así que PRO todavía no se activó. Revisá el medio de pago en Mercado Pago, o cancelá la suscripción para empezar de nuevo.');
  });

  it('mientras el pago no llega dice que lo está esperando', () => {
    expect(texto(detalleRenovacion({ ...pro, plan: 'FREE', estado: 'TRIAL', renovacion: activa }))).toBe(
      'Estamos esperando que Mercado Pago confirme el pago. PRO se activa solo cuando llegue.');
  });

  it('con PRO vencido por un pago devuelto no promete una confirmación', () => {
    expect(texto(detalleRenovacion({ ...pro, estado: 'VENCIDA', renovacion: activa }))).toBe(
      'El último pago no está acreditado, por eso PRO está pausado. Si te parece un error, escribí a soporte.');
  });

  it('con una cortesía vigente avisa que la suscripción se sigue cobrando', () => {
    expect(texto(detalleRenovacion({ ...pro, cortesiaProHasta: '2027-06-30', renovacion: activa }))).toBe(
      'Además tenés una suscripción activa en Mercado Pago de $ 24.900 por mes. Próximo cobro: 24/01/2027.');
  });
});

describe('detalleOferta', () => {
  const oferta = { precioMensual: 14900, moneda: 'ARS', contratacionDisponible: true, precioDespues: 24900, mesesPromocion: 6 };
  it('dice cuánto dura el precio de fundador y cuánto sale después', () => {
    expect(detalleOferta(oferta)?.replace(/\u00A0/g, ' ')).toBe('Precio de fundador durante 6 meses. Después, $ 24.900 por mes.');
    expect(detalleOferta({ ...oferta, mesesPromocion: 1 })?.replace(/\u00A0/g, ' ')).toBe('Precio de fundador durante 1 mes. Después, $ 24.900 por mes.');
  });
  it('sin promoción no dice nada', () => {
    expect(detalleOferta({ ...oferta, precioDespues: null, mesesPromocion: null })).toBeNull();
  });
});

describe('mensajeCancelar', () => {
  it('en la prueba aclara que la prueba sigue', () => {
    expect(mensajeCancelar({ ...pro, plan: 'FREE', estado: 'TRIAL', fechaFinTrial: '2027-01-03', renovacion: activa })).toBe(
      'Vas a cancelar la suscripción en Mercado Pago. Tu prueba PRO sigue hasta el 03/01/2027 y no se te cobra nada más. ¿Querés continuar?');
  });
  it('sin PRO vigente dice con qué queda el taller', () => {
    for (const sus of [{ ...pro, estado: 'VENCIDA' as const }, { ...pro, plan: 'FREE' as const }]) {
      expect(mensajeCancelar({ ...sus, renovacion: { ...activa, estado: 'PAUSADA' } })).toBe(
        'Vas a cancelar la suscripción en Mercado Pago. El taller queda en el plan gratis, no se te cobra nada más y podés volver a contratar PRO cuando quieras. ¿Querés continuar?');
    }
  });
  it('con una cortesía aclara que PRO sigue', () => {
    expect(mensajeCancelar({ ...pro, cortesiaProHasta: '2027-06-30', renovacion: activa })).toBe(
      'Vas a cancelar la suscripción en Mercado Pago. Seguís con PRO de cortesía hasta 30/06/2027 y no se te cobra nada más. ¿Querés continuar?');
  });
  it('con PRO pagado conserva el mensaje del período', () => {
    expect(mensajeCancelar({ ...pro, accesoProHasta: '2027-01-24T12:00:00-03:00', renovacion: activa })).toContain('Seguís con PRO hasta el 24/01/2027');
  });
});
