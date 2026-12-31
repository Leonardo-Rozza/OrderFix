import { z } from 'zod';
import { TIPOS_EQUIPO } from './tipos';
import { texto, textoLargo } from '../../utils/texto';

export const schema = z.object({
  tipo: z.enum(TIPOS_EQUIPO),
  marca: texto(60).min(1, 'La marca es requerida'),
  modelo: texto(60).min(1, 'El modelo es requerido'),
  clienteId: z.number({ message: 'Seleccioná un cliente' }).min(1, 'Seleccioná un cliente'),
  imei: texto(30).optional().or(z.literal('')),
  color: texto(40).optional().or(z.literal('')),
  descripcion: textoLargo(255).optional().or(z.literal('')),
});

export type EquipoFormData = z.infer<typeof schema>;
