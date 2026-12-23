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

  it('no inventa modelos para una marca desconocida ni para tipos sin lista', () => {
    expect(modelosSugeridos('CELULAR', 'Marca del barrio')).toEqual([]);
    expect(modelosSugeridos('CELULAR', '')).toEqual([]);
    expect(modelosSugeridos('MONITOR', 'LG')).toEqual([]);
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
