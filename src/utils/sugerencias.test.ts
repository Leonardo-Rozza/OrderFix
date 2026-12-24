import { describe, expect, it } from 'vitest';
import { filtrarSugerencias, sugerenciaIgual } from './sugerencias';

const modelos = ['Galaxy S24', 'Galaxy A54', 'Galaxy A52', 'Galaxy A05', 'Moto G54'].map((label) => ({ label }));
const nombres = (texto: string) => filtrarSugerencias(modelos, texto).map(({ label }) => label);

describe('filtrarSugerencias', () => {
  it('sin texto devuelve todo en su orden', () => {
    expect(nombres('  ')).toEqual(modelos.map(({ label }) => label));
  });

  it('encuentra por una parte del nombre, sin mayúsculas ni espacios exactos', () => {
    expect(nombres('a5')).toEqual(['Galaxy A54', 'Galaxy A52']);
    expect(nombres('galaxya54')).toEqual(['Galaxy A54']);
    expect(nombres('54 galaxy')).toEqual(['Galaxy A54']);
  });

  it('encuentra un código con guiones aunque se escriba sin ellos', () => {
    const codigos = ['KB-32-2212-LED', 'NG-2103'].map((label) => ({ label }));
    expect(filtrarSugerencias(codigos, 'kb322212').map(({ label }) => label)).toEqual(['KB-32-2212-LED']);
    expect(filtrarSugerencias(codigos, 'ng 2103').map(({ label }) => label)).toEqual(['NG-2103']);
  });

  it('un guion solo no trae toda la lista', () => {
    expect(nombres('-')).toEqual([]);
  });

  it('pone primero lo que empieza con lo escrito', () => {
    const marcas = [{ label: 'Grundig' }, { label: 'LG' }, { label: 'Gigabyte' }];
    expect(filtrarSugerencias(marcas, 'g').map(({ label }) => label)).toEqual(['Grundig', 'Gigabyte', 'LG']);
  });

  it('encuentra una marca por el nombre con el que se la conoce', () => {
    const marcas = [{ label: 'Apple', buscar: ['iPhone'] }, { label: 'Samsung' }];
    expect(filtrarSugerencias(marcas, 'ipho').map(({ label }) => label)).toEqual(['Apple']);
  });
});

describe('sugerenciaIgual', () => {
  it('reconoce la misma palabra escrita distinto, pero no una parecida', () => {
    expect(sugerenciaIgual(modelos, ' galaxy  a54 ')?.label).toBe('Galaxy A54');
    expect(sugerenciaIgual(modelos, 'GALAXYA54')?.label).toBe('Galaxy A54');
    expect(sugerenciaIgual(modelos, 'A54')).toBeUndefined();
    expect(sugerenciaIgual(modelos, '')).toBeUndefined();
  });
});
