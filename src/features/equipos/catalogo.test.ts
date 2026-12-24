import { describe, expect, it } from 'vitest';
import { CATALOGO, marcasSugeridas, modelosSugeridos } from './catalogo';
import { filtrarSugerencias } from '../../utils/sugerencias';
import { TIPOS_EQUIPO } from './tipos';

const nombres = (sugerencias: { label: string }[]) => sugerencias.map(({ label }) => label);

describe('catálogo de marcas y modelos', () => {
  it('sugiere las marcas del tipo elegido', () => {
    expect(nombres(marcasSugeridas('NOTEBOOK'))).toEqual(expect.arrayContaining(['Lenovo', 'HP', 'Asus', 'Apple']));
    expect(nombres(marcasSugeridas('NOTEBOOK'))).not.toContain('Motorola');
    expect(nombres(marcasSugeridas('CELULAR'))).toEqual(expect.arrayContaining(['Samsung', 'Motorola', 'Apple', 'Xiaomi']));
  });

  it('sin clasificar ofrece las marcas de todos los tipos, sin repetir', () => {
    const marcas = nombres(marcasSugeridas('OTRO'));
    expect(marcas).toEqual(expect.arrayContaining(['Samsung', 'Lenovo', 'Sony', 'Noblex']));
    expect(new Set(marcas).size).toBe(marcas.length);
  });

  it('sugiere los modelos de la marca según el tipo', () => {
    expect(nombres(modelosSugeridos('CELULAR', 'Samsung'))).toContain('Galaxy A54');
    expect(nombres(modelosSugeridos('CELULAR', 'Samsung'))).not.toContain('Galaxy Tab S9');
    expect(nombres(modelosSugeridos('TABLET', 'Samsung'))).toContain('Galaxy Tab S9');
    expect(nombres(modelosSugeridos('OTRO', 'Samsung'))).toEqual(expect.arrayContaining(['Galaxy A54', 'Galaxy Tab S9']));
  });

  it('en notebooks sugiere la línea o el modelo con que se las conoce', () => {
    const encontrar = (tipo: 'NOTEBOOK' | 'PC_ESCRITORIO', marca: string, texto: string) =>
      nombres(filtrarSugerencias(modelosSugeridos(tipo, marca), texto));
    expect(encontrar('NOTEBOOK', 'Apple', 'air m1')).toEqual(['MacBook Air 13 M1 (2020)']);
    expect(encontrar('NOTEBOOK', 'Apple', 'pro 2015')).toHaveLength(2);
    expect(encontrar('NOTEBOOK', 'Lenovo', 't480')).toEqual(['ThinkPad T480s', 'ThinkPad T480']);
    expect(encontrar('NOTEBOOK', 'HP', '250 g8')).toEqual(['250 G8']);
    expect(encontrar('PC_ESCRITORIO', 'Apple', 'mac mini').length).toBeGreaterThan(0);
    for (const marca of ['Lenovo', 'HP', 'Dell', 'Asus', 'Acer', 'Apple', 'Samsung', 'Exo', 'Bangho', 'MSI']) {
      expect(modelosSugeridos('NOTEBOOK', marca).length, marca).toBeGreaterThan(0);
    }
  });

  it('reconoce la marca aunque esté escrita distinto', () => {
    expect(nombres(modelosSugeridos('CELULAR', '  samsung '))).toContain('Galaxy A54');
  });

  it('toda marca tiene modelos, salvo las excepciones conocidas', () => {
    const vacias = Object.entries(CATALOGO).flatMap(([tipo, marcas]) =>
      Object.entries(marcas).filter(([, modelos]) => modelos.length === 0).map(([marca]) => `${tipo} ${marca}`));
    // Las armadas no tienen modelo; de los TV Grundig que se venden acá no hay una fuente confiable.
    expect(vacias).toEqual(['PC_ESCRITORIO Armada', 'PC_ESCRITORIO CX', 'TV Grundig']);
  });

  it('en TV, monitores y PC sugiere el código o la línea que figura en el equipo', () => {
    const encontrar = (tipo: 'TV' | 'MONITOR' | 'PC_ESCRITORIO', marca: string, texto: string) =>
      nombres(filtrarSugerencias(modelosSugeridos(tipo, marca), texto));
    expect(encontrar('TV', 'Noblex', 'dk50x6500')).toContain('DK50X6500');
    expect(encontrar('TV', 'Philips', '32phd6825')).toContain('32PHD6825');
    expect(encontrar('TV', 'Ken Brown', 'kb322212')).toContain('KB-32-2212-LED');
    expect(encontrar('MONITOR', 'LG', '24mk430')).toContain('24MK430H');
    expect(encontrar('PC_ESCRITORIO', 'Dell', 'optiplex 3080')).toContain('OptiPlex 3080');
  });

  it('no inventa modelos para una marca desconocida', () => {
    expect(modelosSugeridos('CELULAR', 'Marca del barrio')).toEqual([]);
    expect(modelosSugeridos('CELULAR', '')).toEqual([]);
  });

  it('cada tipo tiene marcas, y ningún nombre se repite ni supera lo que acepta el backend', () => {
    for (const tipo of TIPOS_EQUIPO) {
      expect(marcasSugeridas(tipo).length, tipo).toBeGreaterThan(0);
      if (tipo === 'OTRO') continue;
      const marcas = Object.keys(CATALOGO[tipo]);
      expect(new Set(marcas.map((marca) => marca.toLowerCase())).size, tipo).toBe(marcas.length);
      for (const [marca, modelos] of Object.entries(CATALOGO[tipo])) {
        expect(new Set(modelos.map((modelo) => modelo.toLowerCase())).size, `${tipo} ${marca}`).toBe(modelos.length);
        for (const nombre of [marca, ...modelos]) {
          expect(nombre).toBe(nombre.trim());
          expect(nombre.length, nombre).toBeLessThanOrEqual(60);
        }
      }
    }
  });
});
