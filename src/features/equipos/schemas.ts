import { z } from 'zod';
import { TIPOS_EQUIPO } from './tipos';

export const schema = z.object({
  tipo: z.enum(TIPOS_EQUIPO),
  marca: z.string().trim().min(1, 'La marca es requerida').max(60, 'Máximo 60 caracteres'),
  modelo: z.string().trim().min(1, 'El modelo es requerido').max(60, 'Máximo 60 caracteres'),
  clienteId: z.number({ message: 'Seleccioná un cliente' }).min(1, 'Seleccioná un cliente'),
  imei: z.string().max(30, 'Máximo 30 caracteres').optional().or(z.literal('')),
  color: z.string().max(40, 'Máximo 40 caracteres').optional().or(z.literal('')),
  descripcion: z.string().max(255, 'Máximo 255 caracteres').optional().or(z.literal('')),
});

export type EquipoFormData = z.infer<typeof schema>;
