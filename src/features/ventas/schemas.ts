import { z } from 'zod';
import { MOTIVO_MAX, NOMBRE_MAX } from './calculos';

export const articuloSueltoSchema = z.object({
  nombre: z.string().trim().min(1, 'Escribí qué es').max(NOMBRE_MAX, `Máximo ${NOMBRE_MAX} caracteres`),
  precio: z.number({ message: 'Poné el precio' }).positive('Poné el precio'),
});
export type ArticuloSueltoForm = z.infer<typeof articuloSueltoSchema>;

export const anulacionSchema = z.object({
  motivo: z.string().trim().min(1, 'Contá por qué se anula').max(MOTIVO_MAX, `Máximo ${MOTIVO_MAX} caracteres`),
  devolverStock: z.boolean(),
});
export type AnulacionForm = z.infer<typeof anulacionSchema>;
