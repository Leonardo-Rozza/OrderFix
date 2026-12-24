import { describe, expect, it } from 'vitest';
import { accionDeCarga, columnasSinUsar, faltaParaRevisar, letraDeColumna, nombreDeColumna, problemaDelArchivo, resumenDeCarga } from './calculos';
import type { ColumnasElegidas } from './types';

const ninguna: ColumnasElegidas = { nombre: null, costo: null, stock: null, precio: null, codigo: null, categoria: null };

describe('importar artículos: cuentas y textos', () => {
  it('avisa lo que no se puede leer antes de mandarlo', () => {
    expect(problemaDelArchivo({ name: 'Lista.XLSX', size: 1000 })).toBeNull();
    expect(problemaDelArchivo({ name: 'lista.xls', size: 1000 })).toMatch(/\.xlsx/);
    expect(problemaDelArchivo({ name: 'lista.csv', size: 1000 })).toMatch(/Google Sheets/);
    expect(problemaDelArchivo({ name: 'lista.xlsx', size: 1024 * 1024 + 1 })).toMatch(/1 MB/);
  });

  it('nombra las columnas como Excel cuando no tienen título', () => {
    expect([0, 25, 26, 39].map(letraDeColumna)).toEqual(['A', 'Z', 'AA', 'AN']);
    expect(nombreDeColumna({ indice: 1, titulo: null, ejemplos: [] })).toBe('Columna B');
    expect(columnasSinUsar([{ indice: 0, titulo: 'A', ejemplos: [] }, { indice: 1, titulo: 'Notas', ejemplos: [] }], { ...ninguna, nombre: 0 }))
      .toEqual([{ indice: 1, titulo: 'Notas', ejemplos: [] }]);
  });

  it('dice qué falta para revisar', () => {
    expect(faltaParaRevisar(ninguna)).toMatch(/dónde|qué columna está el artículo/);
    expect(faltaParaRevisar({ ...ninguna, nombre: 0, costo: 2, precio: 2 })).toBe('Elegiste la misma columna para Costo y Precio de venta.');
    expect(faltaParaRevisar({ ...ninguna, nombre: 0 })).toBeNull();
  });

  it('el botón y el resultado dicen cuántos', () => {
    expect(accionDeCarga(280, 15)).toBe('Cargar 280 artículos y actualizar 15');
    expect(accionDeCarga(1, 0)).toBe('Cargar 1 artículo');
    expect(accionDeCarga(0, 1)).toBe('Actualizar 1 artículo');
    expect(resumenDeCarga({ nuevos: 280, cambiados: 1, iguales: 0, problemas: 5, omitidos: 1 })).toEqual({
      titulo: '280 artículos nuevos y 1 actualizado',
      detalle: ['1 quedó afuera porque lo sacaste', '5 no se cargaron por un problema en su fila'],
    });
    expect(resumenDeCarga({ nuevos: 0, cambiados: 0, iguales: 3, problemas: 0, omitidos: 0 }).titulo).toBe('No hubo nada para cambiar');
  });
});
