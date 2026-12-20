import { describe, expect, it } from 'vitest';
import { ESTADOS, ESTADOS_ORDEN } from '../../config/estados';
import { avanceDe, avanceHacia, etiquetaAvance } from './avance';

describe('avance', () => {
  it('names the destination state', () => {
    expect(etiquetaAvance('EN_DIAGNOSTICO')).toBe('Pasar a En diagnóstico');
    expect(etiquetaAvance('LISTO_SIN_REPARAR')).toBe('Pasar a Listo sin reparar');
  });

  it('delivering is called by what it does', () => {
    expect(etiquetaAvance('ENTREGADO')).toBe('Entregar equipo');
  });

  it('carries the colour, the description and the stage of the destination', () => {
    expect(avanceHacia('PRESUPUESTADO')).toEqual({
      destino: 'PRESUPUESTADO',
      label: 'Pasar a Presupuestado',
      descripcion: ESTADOS.PRESUPUESTADO.descripcion,
      cssVar: ESTADOS.PRESUPUESTADO.cssVar,
      faseLabel: 'Aprobación',
    });
    expect(avanceHacia('ENTREGADO').faseLabel).toBe('Cerradas');
  });

  it('every normal next state resolves to a labelled destination in a stage', () => {
    ESTADOS_ORDEN.forEach((estado) => {
      const avance = avanceDe({ estado, transicionesPermitidas: undefined });
      if (!ESTADOS[estado].next) return expect(avance).toBeNull();
      expect(avance?.destino).toBe(ESTADOS[estado].next);
      expect(avance?.faseLabel).toEqual(expect.any(String));
    });
  });

  it('offers nothing when the backend does not allow the normal next state', () => {
    expect(avanceDe({ estado: 'INGRESADO', transicionesPermitidas: ['CANCELADO'] })).toBeNull();
    expect(avanceDe({ estado: 'ENTREGADO', transicionesPermitidas: [] })).toBeNull();
  });
});
