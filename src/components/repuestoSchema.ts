import { z } from 'zod';

/** Topes del backend (`RepuestoRequestDTO`): nombre 120, descripción 255, precio DECIMAL(10,2). */
export const NOMBRE_MAX = 120;
export const DESCRIPCION_MAX = 255;
export const PRECIO_MAX = 99_999_999.99;

/** Error de un monto en pesos (costo o precio) o undefined si es válido. Admite hasta 2 decimales. */
export const errorDeMonto = (valor: number): string | undefined => {
  if (valor < 0) return 'Mínimo 0';
  if (valor > PRECIO_MAX) return 'Máximo $99.999.999,99';
  if (Math.abs(valor * 100 - Math.round(valor * 100)) >= 1e-6) return 'Máximo 2 decimales';
  return undefined;
};

const MENSAJE_CANTIDAD = 'La cantidad es un número entero, mínimo 1';

interface Opciones {
  /** El repuesto mueve stock del inventario: la cantidad es obligatoria. */
  usaCantidad: boolean;
  /** Unidades que se pueden usar (stock del artículo, más lo que este repuesto ya tiene tomado). */
  disponible?: number;
}

export const crearRepuestoSchema = ({ usaCantidad, disponible }: Opciones) => z.object({
  nombre: z.string().trim().min(1, 'El nombre es requerido').max(NOMBRE_MAX, `Máximo ${NOMBRE_MAX} caracteres`),
  descripcion: z.string().max(DESCRIPCION_MAX, `Máximo ${DESCRIPCION_MAX} caracteres`).optional().or(z.literal('')),
  precio: z
    .number({ message: 'El precio es requerido' })
    .min(0, 'Mínimo 0')
    .max(PRECIO_MAX, 'Máximo $99.999.999,99')
    .refine((valor) => Math.abs(valor * 100 - Math.round(valor * 100)) < 1e-6, 'Máximo 2 decimales'),
  reparacionId: z.union([z.number(), z.nan(), z.literal('')]).optional(),
  articuloId: z.union([z.number(), z.nan(), z.literal('')]).optional(),
  cantidad: z.union([z.number(), z.nan(), z.literal('')]).optional(),
  /** Opcional: vacío = sin costo. Solo lo completan los administradores. */
  costo: z.union([z.number(), z.nan(), z.literal('')]).optional(),
}).superRefine((datos, ctx) => {
  if (typeof datos.costo === 'number' && !Number.isNaN(datos.costo)) {
    const message = errorDeMonto(datos.costo);
    if (message) ctx.addIssue({ code: 'custom', path: ['costo'], message });
  }
  if (!usaCantidad) return;
  const { cantidad } = datos;
  if (typeof cantidad !== 'number' || !Number.isInteger(cantidad) || cantidad < 1) {
    ctx.addIssue({ code: 'custom', path: ['cantidad'], message: MENSAJE_CANTIDAD });
  } else if (disponible !== undefined && cantidad > disponible) {
    ctx.addIssue({ code: 'custom', path: ['cantidad'], message: `Solo hay ${disponible} disponible${disponible === 1 ? '' : 's'}` });
  }
});

export type RepuestoFormData = z.infer<ReturnType<typeof crearRepuestoSchema>>;
