import { z } from 'zod';
import { esTelefonoValido, MENSAJE_TELEFONO_INVALIDO, TELEFONO_MAX } from '../../utils/telefono';
import { limpiarTexto, texto } from '../../utils/texto';

/** Un cliente con teléfono viejo (que el backend aceptó antes) se puede seguir guardando sin tocarlo. */
export const crearSchema = (telefonoGuardado?: string) => z.object({
  nombre: texto(60).min(1, 'El nombre es requerido'),
  apellido: texto(60).min(1, 'El apellido es requerido'),
  telefono: texto(TELEFONO_MAX).min(1, 'El teléfono es requerido')
    .refine((valor) => valor === limpiarTexto(telefonoGuardado ?? '') || esTelefonoValido(valor), MENSAJE_TELEFONO_INVALIDO),
  email: texto(120).refine(
    (value) => value === '' || z.string().email().safeParse(value).success,
    'Email inválido',
  ).optional(),
  direccion: texto(255).optional().or(z.literal('')),
});

export type ClienteFormData = z.infer<ReturnType<typeof crearSchema>>;
