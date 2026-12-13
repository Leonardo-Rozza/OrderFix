import { z } from 'zod';
import { esTelefonoValido, MENSAJE_TELEFONO_INVALIDO, TELEFONO_MAX } from '../../utils/telefono';

/** Un cliente con teléfono viejo (que el backend aceptó antes) se puede seguir guardando sin tocarlo. */
export const crearSchema = (telefonoGuardado?: string) => z.object({
  nombre: z.string().trim().min(1, 'El nombre es requerido').max(60, 'Máximo 60 caracteres'),
  apellido: z.string().trim().min(1, 'El apellido es requerido').max(60, 'Máximo 60 caracteres'),
  telefono: z.string().trim().min(1, 'El teléfono es requerido').max(TELEFONO_MAX, `Máximo ${TELEFONO_MAX} caracteres`)
    .refine((valor) => valor === telefonoGuardado?.trim() || esTelefonoValido(valor), MENSAJE_TELEFONO_INVALIDO),
  email: z.string().trim().max(120).refine(
    (value) => value === '' || z.string().email().safeParse(value).success,
    'Email inválido',
  ).optional(),
  direccion: z.string().max(255, 'Máximo 255 caracteres').optional().or(z.literal('')),
});

export type ClienteFormData = z.infer<ReturnType<typeof crearSchema>>;
