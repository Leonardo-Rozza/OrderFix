import { z } from 'zod';
import { dateInputError } from '../../utils/dateInput';

export const DETALLE_MAX = 200;
export const MOTIVO_MAX = 200;

/** El primer día que acepta el backend: doce meses antes de hoy. */
export const primerDiaPermitido = (hoy: string): string => {
  const [year, month, day] = hoy.split('-');
  return `${Number(year) - 1}-${month}-${month === '02' && day === '29' ? '28' : day}`;
};

export const salidaSchema = (hoy: string) => z.object({
  monto: z.number({ message: 'Poné el monto' }).positive('Poné el monto'),
  categoria: z.enum(['MERCADERIA', 'ENVIOS', 'SERVICIOS', 'SUELDOS', 'RETIRO', 'OTRO'], { message: 'Elegí en qué se fue' }),
  metodo: z.enum(['EFECTIVO', 'TRANSFERENCIA', 'TARJETA', 'MERCADOPAGO', 'OTRO'], { message: 'Elegí cómo se pagó' }),
  detalle: z.string().trim().max(DETALLE_MAX, `Máximo ${DETALLE_MAX} caracteres`),
  fecha: z.string().superRefine((fecha, contexto) => {
    const mensaje = !fecha ? 'Poné la fecha'
      : dateInputError(fecha) ? 'Esa fecha no existe'
        : fecha > hoy ? 'No puede ser un día que todavía no llegó'
          : fecha < primerDiaPermitido(hoy) ? 'Puede ser de hasta 12 meses atrás'
            : null;
    if (mensaje) contexto.addIssue({ code: 'custom', message: mensaje });
  }),
}).refine(({ categoria, detalle }) => categoria !== 'OTRO' || !!detalle?.trim(), {
  path: ['detalle'],
  message: 'Contá en qué se gastó',
  // También con otros campos sin completar: así se marca todo junto.
  when: () => true,
});
export type SalidaForm = z.infer<ReturnType<typeof salidaSchema>>;

export const anulacionSchema = z.object({
  motivo: z.string().trim().min(1, 'Contá por qué se anula').max(MOTIVO_MAX, `Máximo ${MOTIVO_MAX} caracteres`),
});
export type AnulacionForm = z.infer<typeof anulacionSchema>;
