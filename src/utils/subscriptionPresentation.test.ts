import { describe, expect, it } from 'vitest';
import {
  paidAccessDeadline, paidAccessLabel, cancellationMessage, formatCalendarDate, formatCalendarDay,
} from './subscriptionPresentation';
import type { Suscripcion } from '../types';
const paid: Suscripcion = {
  plan: 'PRO', estado: 'ACTIVA', fechaInicio: null, fechaFinTrial: null, proximoCobro: null,
  reparacionesEsteMes: 0, limiteReparacionesMes: null,
  funciones: { inventario: true, cobros: true, empleadosMultiples: true },
  accesoProHasta: '2030-11-08T10:45:00-03:00', renovacionCancelada: true,
};
describe('paid access presentation', () => {
  it('presents the paid date as a local dd/mm/aaaa without time or UTC', () => {
    expect(paidAccessLabel(paid)).toBe('08/11/2030');
    expect(paidAccessLabel(paid)).not.toMatch(/UTC|:/);
    expect(paidAccessDeadline(paid)).toBe(Date.parse('2030-11-08T13:45:00Z'));
  });
  it('explains in voseo that PRO stays until the paid date', () => {
    const message = cancellationMessage(paid);
    expect(message).toContain('Seguís con PRO hasta el 08/11/2030');
    expect(message).toContain('plan gratis');
    expect(message).toContain('¿Querés continuar?');
    expect(message).not.toMatch(/Deseas|UTC/);
  });
  it.each([null, undefined, '', 'invalid', '2030-11-08', '2030-11-08T13:45:00', '2030-02-30T13:45:00Z', '2030-11-08T24:00:00Z'])('does not fabricate a paid date from %s', expiry => {
    const unknown = { ...paid, accesoProHasta: expiry, proximoCobro: '2030-11-08' };
    expect(paidAccessLabel(unknown)).toBeNull();
    expect(cancellationMessage(unknown)).toContain('período que ya pagaste');
  });
});

describe('calendar dates', () => {
  it('formats a server calendar date without shifting the day', () => {
    expect(formatCalendarDate('2026-12-24')).toBe('24/12/2026');
    expect(formatCalendarDay('2026-12-24')).toBe('24/12');
    expect(formatCalendarDate(null)).toBeNull();
    expect(formatCalendarDate('garbage')).toBeNull();
  });
});
