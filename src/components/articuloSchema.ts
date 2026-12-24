import { z } from 'zod';
import { PRECIO_MAX } from './repuestoSchema';

/** Topes del backend (`ArticuloRequestDTO`): nombre 120, descripción 255, SKU 60, importes DECIMAL(10,2), stock int. */
export const NOMBRE_MAX = 120;
export const DESCRIPCION_MAX = 255;
export const SKU_MAX = 60;
export const CATEGORIA_MAX = 40;
export const STOCK_MAX = 2_147_483_647;
export const MOTIVO_MAX = 255;

const MAXIMO_IMPORTE = 'Máximo $99.999.999,99';

/** Un campo numérico vacío llega como '' o NaN (inputs con `valueAsNumber`). */
const opcional = z.union([z.number(), z.nan(), z.literal('')]).optional();

const esNumero = (valor: unknown): valor is number => typeof valor === 'number' && !Number.isNaN(valor);
const tieneDosDecimales = (valor: number) => Math.abs(valor * 100 - Math.round(valor * 100)) < 1e-6;

export const articuloSchema = z.object({
  nombre: z.string().trim().min(1, 'El nombre es requerido').max(NOMBRE_MAX, `Máximo ${NOMBRE_MAX} caracteres`),
  sku: z.string().max(SKU_MAX, `Máximo ${SKU_MAX} caracteres`).optional(),
  descripcion: z.string().max(DESCRIPCION_MAX, `Máximo ${DESCRIPCION_MAX} caracteres`).optional(),
  categoria: z.string().max(CATEGORIA_MAX, `Máximo ${CATEGORIA_MAX} caracteres`).optional(),
  precio: z
    .number({ message: 'El precio es requerido' })
    .min(0, 'Mínimo 0')
    .max(PRECIO_MAX, MAXIMO_IMPORTE)
    .refine(tieneDosDecimales, 'Máximo 2 decimales'),
  costo: opcional,
  stock: opcional,
  stockMinimo: opcional,
}).superRefine((datos, ctx) => {
  const costo = datos.costo;
  if (esNumero(costo)) {
    if (costo < 0) ctx.addIssue({ code: 'custom', path: ['costo'], message: 'Mínimo 0' });
    else if (costo > PRECIO_MAX) ctx.addIssue({ code: 'custom', path: ['costo'], message: MAXIMO_IMPORTE });
    else if (!tieneDosDecimales(costo)) ctx.addIssue({ code: 'custom', path: ['costo'], message: 'Máximo 2 decimales' });
  }
  for (const campo of ['stock', 'stockMinimo'] as const) {
    const valor = datos[campo];
    if (!esNumero(valor)) continue;
    if (!Number.isInteger(valor)) ctx.addIssue({ code: 'custom', path: [campo], message: 'Tiene que ser un número entero' });
    else if (valor < 0) ctx.addIssue({ code: 'custom', path: [campo], message: 'Mínimo 0' });
    else if (valor > STOCK_MAX) ctx.addIssue({ code: 'custom', path: [campo], message: 'Máximo 2.147.483.647' });
  }
});

export type ArticuloFormData = z.infer<typeof articuloSchema>;
