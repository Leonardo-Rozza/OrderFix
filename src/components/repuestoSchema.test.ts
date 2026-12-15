import { describe, expect, it } from 'vitest';
import { crearRepuestoSchema } from './repuestoSchema';

const base = { nombre: 'Pantalla', descripcion: '', precio: 1000 };
const mensajes = (datos: Record<string, unknown>, opciones = { usaCantidad: false } as Parameters<typeof crearRepuestoSchema>[0]) => {
  const result = crearRepuestoSchema(opciones).safeParse({ ...base, ...datos });
  return result.success ? [] : result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
};

describe('crearRepuestoSchema', () => {
  it('acepta los topes exactos', () => {
    expect(mensajes({ nombre: 'a'.repeat(120), descripcion: 'b'.repeat(255), precio: 99999999.99 })).toEqual([]);
  });

  it('el nombre se recorta, es obligatorio y tiene hasta 120 caracteres', () => {
    expect(mensajes({ nombre: '   ' })).toEqual(['nombre: El nombre es requerido']);
    expect(mensajes({ nombre: ` ${'a'.repeat(121)} ` })).toEqual(['nombre: Máximo 120 caracteres']);
    expect(mensajes({ nombre: ` ${'a'.repeat(120)} ` })).toEqual([]);
  });

  it('la descripción tiene hasta 255 caracteres', () => {
    expect(mensajes({ descripcion: 'b'.repeat(256) })).toEqual(['descripcion: Máximo 255 caracteres']);
  });

  it('el precio va de 0 a 99.999.999,99 con hasta 2 decimales', () => {
    expect(mensajes({ precio: 0 })).toEqual([]);
    expect(mensajes({ precio: -1 })).toEqual(['precio: Mínimo 0']);
    expect(mensajes({ precio: 100000000 })).toEqual(['precio: Máximo $99.999.999,99']);
    expect(mensajes({ precio: 12.345 })).toEqual(['precio: Máximo 2 decimales']);
    expect(mensajes({ precio: 12.5 })).toEqual([]);
    expect(mensajes({ precio: Number.NaN })).toEqual(['precio: El precio es requerido']);
  });

  it('la cantidad es un entero desde 1 cuando el repuesto mueve stock', () => {
    const con = { usaCantidad: true };
    expect(mensajes({ cantidad: 1 }, con)).toEqual([]);
    expect(mensajes({ cantidad: 0 }, con)).toEqual(['cantidad: La cantidad es un número entero, mínimo 1']);
    expect(mensajes({ cantidad: 1.5 }, con)).toEqual(['cantidad: La cantidad es un número entero, mínimo 1']);
    expect(mensajes({ cantidad: Number.NaN }, con)).toEqual(['cantidad: La cantidad es un número entero, mínimo 1']);
  });

  it('la cantidad no pasa de lo disponible', () => {
    const con = { usaCantidad: true, disponible: 3 };
    expect(mensajes({ cantidad: 3 }, con)).toEqual([]);
    expect(mensajes({ cantidad: 4 }, con)).toEqual(['cantidad: Solo hay 3 disponibles']);
    expect(mensajes({ cantidad: 2 }, { usaCantidad: true, disponible: 1 })).toEqual(['cantidad: Solo hay 1 disponible']);
  });

  it('sin stock vinculado ignora la cantidad', () => {
    expect(mensajes({ cantidad: 0 })).toEqual([]);
  });
});
