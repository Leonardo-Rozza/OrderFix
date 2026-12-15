import { describe, expect, it } from 'vitest';
import { articuloSchema, NOMBRE_MAX, DESCRIPCION_MAX, SKU_MAX } from './articuloSchema';

const valido = { nombre: 'Pantalla', precio: 100 };
const mensajes = (datos: Record<string, unknown>) => {
  const resultado = articuloSchema.safeParse({ ...valido, ...datos });
  return resultado.success ? {} : Object.fromEntries(resultado.error.issues.map((i) => [String(i.path[0]), i.message]));
};

describe('articuloSchema (topes del backend)', () => {
  it('acepta un artículo mínimo', () => {
    expect(articuloSchema.safeParse(valido).success).toBe(true);
  });

  it('el nombre es obligatorio, recortado y de hasta 120', () => {
    expect(mensajes({ nombre: '   ' }).nombre).toMatch(/requerido/i);
    expect(mensajes({ nombre: 'a'.repeat(NOMBRE_MAX) }).nombre).toBeUndefined();
    expect(mensajes({ nombre: 'a'.repeat(NOMBRE_MAX + 1) }).nombre).toBe('Máximo 120 caracteres');
  });

  it('la descripción llega a 255 y el SKU a 60', () => {
    expect(mensajes({ descripcion: 'a'.repeat(DESCRIPCION_MAX) }).descripcion).toBeUndefined();
    expect(mensajes({ descripcion: 'a'.repeat(DESCRIPCION_MAX + 1) }).descripcion).toBe('Máximo 255 caracteres');
    expect(mensajes({ sku: 'a'.repeat(SKU_MAX) }).sku).toBeUndefined();
    expect(mensajes({ sku: 'a'.repeat(SKU_MAX + 1) }).sku).toBe('Máximo 60 caracteres');
  });

  it('precio y costo: mínimo 0, hasta 99.999.999,99 y dos decimales', () => {
    expect(mensajes({ precio: -1 }).precio).toBe('Mínimo 0');
    expect(mensajes({ precio: 99_999_999.99 }).precio).toBeUndefined();
    expect(mensajes({ precio: 100_000_000 }).precio).toBe('Máximo $99.999.999,99');
    expect(mensajes({ precio: 10.005 }).precio).toBe('Máximo 2 decimales');
    expect(mensajes({ precio: 10.5 }).precio).toBeUndefined();
    expect(mensajes({ costo: -1 }).costo).toBe('Mínimo 0');
    expect(mensajes({ costo: 100_000_000 }).costo).toBe('Máximo $99.999.999,99');
    expect(mensajes({ costo: 1.234 }).costo).toBe('Máximo 2 decimales');
    expect(mensajes({ costo: '' }).costo).toBeUndefined();
    expect(mensajes({ costo: Number.NaN }).costo).toBeUndefined();
  });

  it('stock y stock mínimo: enteros desde 0', () => {
    expect(mensajes({ stock: 1.5 }).stock).toBe('Tiene que ser un número entero');
    expect(mensajes({ stock: -1 }).stock).toBe('Mínimo 0');
    expect(mensajes({ stock: 0 }).stock).toBeUndefined();
    expect(mensajes({ stockMinimo: 2.5 }).stockMinimo).toBe('Tiene que ser un número entero');
    expect(mensajes({ stockMinimo: -3 }).stockMinimo).toBe('Mínimo 0');
    expect(mensajes({ stockMinimo: Number.NaN }).stockMinimo).toBeUndefined();
    expect(mensajes({ stock: 3_000_000_000 }).stock).toBe('Máximo 2.147.483.647');
  });
});
