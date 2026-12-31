import { z } from 'zod';
import { MOTIVO_MAX, NOMBRE_MAX } from './calculos';
import { texto, textoLargo } from '../../utils/texto';

export const articuloSueltoSchema = z.object({
  nombre: texto(NOMBRE_MAX).min(1, 'Escribí qué es'),
  precio: z.number({ message: 'Poné el precio' }).positive('Poné el precio'),
});
export type ArticuloSueltoForm = z.infer<typeof articuloSueltoSchema>;

export const anulacionSchema = z.object({
  motivo: textoLargo(MOTIVO_MAX).min(1, 'Contá por qué se anula'),
  devolverStock: z.boolean(),
});
export type AnulacionForm = z.infer<typeof anulacionSchema>;
