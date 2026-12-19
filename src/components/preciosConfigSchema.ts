import { z } from 'zod';

export const DOLAR_PROPIO_MAX = 9999.99;
export const RECARGO_MAX = 1000;

export const MENSAJE_DOLAR_PROPIO = 'Escribí cuánto vale tu dólar, entre $ 1 y $ 9.999,99';

const tieneDosDecimales = (valor: number) => Math.abs(valor * 100 - Math.round(valor * 100)) < 1e-6;

/** El recargo se escribe como texto ("12,5"); vacío = sin recargo. null si no es un número. */
export const leerRecargo = (texto: string): number | null | undefined => {
  const limpio = texto.trim().replace(',', '.');
  if (limpio === '') return null;
  if (!/^-?\d+(\.\d+)?$/.test(limpio)) return undefined;
  return Number(limpio);
};

export const preciosConfigSchema = z.object({
  fuente: z.enum(['OFICIAL', 'PROPIO']),
  dolarPropio: z.union([z.number(), z.nan(), z.literal('')]).optional(),
  recargo: z.string(),
}).superRefine((datos, ctx) => {
  if (datos.fuente === 'PROPIO') {
    const valor = datos.dolarPropio;
    if (typeof valor !== 'number' || Number.isNaN(valor) || valor < 1 || valor > DOLAR_PROPIO_MAX) {
      ctx.addIssue({ code: 'custom', path: ['dolarPropio'], message: MENSAJE_DOLAR_PROPIO });
    }
  }
  const recargo = leerRecargo(datos.recargo);
  if (recargo === undefined || (recargo !== null && recargo < 0)) {
    ctx.addIssue({ code: 'custom', path: ['recargo'], message: 'Escribí un número de 0 en adelante' });
  } else if (recargo !== null && recargo > RECARGO_MAX) {
    ctx.addIssue({ code: 'custom', path: ['recargo'], message: 'El máximo es 1.000 %' });
  } else if (recargo !== null && !tieneDosDecimales(recargo)) {
    ctx.addIssue({ code: 'custom', path: ['recargo'], message: 'Máximo 2 decimales' });
  }
});

export type PreciosConfigFormData = z.infer<typeof preciosConfigSchema>;
