import { z } from 'zod';
import { textoLargo } from '../../utils/texto';

export const NOTA_MAX = 200;

// Vacío no es cero: una caja sin nada se dice escribiendo 0.
export const inicioSchema = z.object({
  contado: z.number({ message: 'Poné cuánto hay. Si no hay nada, poné 0' }),
});
export type InicioForm = z.infer<typeof inicioSchema>;

export const cierreSchema = z.object({
  contado: z.number({ message: 'Poné cuánto contaste. Si no hay nada, poné 0' }),
  queda: z.enum(['TODO', 'PARTE']),
  dejado: z.number().optional(),
  nota: textoLargo(NOTA_MAX),
}).superRefine(({ queda, dejado, contado }, contexto) => {
  if (queda !== 'PARTE') return;
  const mensaje = dejado === undefined ? 'Poné cuánto dejás. Si no dejás nada, poné 0'
    : dejado > contado ? 'No puede ser más de lo que contaste'
      : null;
  if (mensaje) contexto.addIssue({ code: 'custom', path: ['dejado'], message: mensaje });
});
export type CierreForm = z.infer<typeof cierreSchema>;
