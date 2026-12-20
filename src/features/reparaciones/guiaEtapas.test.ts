import { describe, expect, it } from 'vitest';
import { ESTADOS, FASES } from '../../config/estados';
import { caminoNormal, guiaEtapas } from './guiaEtapas';

const estado = (key: string) => guiaEtapas().flatMap((etapa) => etapa.estados).find((item) => item.estado === key)!;

describe('guiaEtapas', () => {
  it('follows the stages of the board, in order', () => {
    expect(guiaEtapas().map(({ label }) => label)).toEqual(FASES.map(({ label }) => label));
  });

  it('puts the normal next state apart from the other ways out', () => {
    expect(estado('INGRESADO')).toMatchObject({
      sigue: 'En diagnóstico',
      tambien: ['Presupuestado', 'En proceso', 'Cancelado'],
    });
  });

  it('every state with a way out says where the normal path goes', () => {
    guiaEtapas().flatMap((etapa) => etapa.estados).forEach((item) => {
      if (ESTADOS[item.estado].next) expect(item.sigue).toBe(ESTADOS[ESTADOS[item.estado].next!].label);
    });
  });

  it('closed states have nowhere to go', () => {
    ['ENTREGADO', 'ABANDONADO', 'CANCELADO'].forEach((key) => {
      expect(estado(key)).toMatchObject({ sigue: null, tambien: [] });
    });
  });
});

describe('caminoNormal', () => {
  it('goes from the intake to the delivery one next state at a time', () => {
    expect(caminoNormal().map(({ label }) => label)).toEqual([
      'Ingresado', 'En diagnóstico', 'Presupuestado', 'En proceso', 'Completado', 'Entregado',
    ]);
  });
});
