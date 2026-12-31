import { z } from 'zod';
import type { PresupuestoItemCreate } from '../types';
import { texto, textoLargo } from '../utils/texto';

export const MAX_ITEMS = 50;
const MAX_TOTAL = 99_999_999.99;

/** El taller elige si le muestra al cliente un precio cerrado o cada parte. */
export type ModoPresupuesto = 'TOTAL' | 'DESGLOSE';

const precio = z.number({ message: 'Cargá el precio' }).min(0, 'El precio no puede ser negativo');

const item = z.object({
  descripcion: texto(255),
  cantidad: z.number({ message: 'Cargá la cantidad' }).int('La cantidad tiene que ser un número entero').min(1, 'La cantidad mínima es 1').max(9999, 'La cantidad máxima es 9999'),
  precioUnitario: precio,
  tipoItem: z.enum(['MANO_DE_OBRA', 'REPUESTO']),
  // '' = sin especificar (el backend la acepta solo en repuestos)
  calidad: z.enum(['', 'ORIGINAL', 'ALTERNATIVO', 'USADO_REACONDICIONADO']),
}).refine((it) => it.tipoItem !== 'REPUESTO' || it.descripcion.trim() !== '', {
  path: ['descripcion'],
  message: 'Escribí qué repuesto es',
  // También cuando falta el precio: así se ven los dos errores juntos.
  when: () => true,
});

type Item = z.infer<typeof item>;

const comun = z.object({
  observaciones: textoLargo(1000).optional(),
  adicional: z.boolean(),
  validezDias: z.number({ message: 'Días' }).int('Ingresá días enteros').min(1, 'Mín. 1').max(365, 'Máx. 365'),
});

// Cada modo valida lo suyo; lo que quedó escrito en el otro no molesta ni se pierde.
const esquemaTotal = comun.extend({
  precioTotal: precio,
  items: z.custom<Item[]>(),
});
const esquemaDesglose = comun.extend({
  precioTotal: z.custom<number>(),
  items: z.array(item).min(1, 'Agregá al menos un ítem').max(MAX_ITEMS, 'Máximo 50 ítems por presupuesto.')
    .refine((items) => items.reduce((total, it) => total + it.cantidad * it.precioUnitario, 0) <= MAX_TOTAL, 'El total no puede superar $ 99.999.999,99'),
});

export type PresupuestoFormData = z.infer<typeof esquemaTotal>;

export const esquemaDe = (modo: ModoPresupuesto) => (modo === 'TOTAL' ? esquemaTotal : esquemaDesglose);

// Vacío para que se vea el placeholder y obligue a cargar un precio (0 es válido).
const SIN_PRECIO = '' as unknown as number;

export const FILA_VACIA: Item = {
  descripcion: '', cantidad: 1, precioUnitario: SIN_PRECIO, tipoItem: 'MANO_DE_OBRA', calidad: '',
};
export const PRESUPUESTO_VACIO: PresupuestoFormData = {
  precioTotal: SIN_PRECIO, items: [FILA_VACIA], observaciones: '', adicional: false, validezDias: 7,
};

export const itemsParaEnviar = (modo: ModoPresupuesto, data: PresupuestoFormData): PresupuestoItemCreate[] =>
  modo === 'TOTAL'
    ? [{ descripcion: 'Precio total', cantidad: 1, precioUnitario: data.precioTotal, tipoItem: 'SIN_DESGLOSE' }]
    : data.items.map((it) => ({
      descripcion: it.descripcion.trim() || 'Mano de obra',
      cantidad: it.cantidad,
      precioUnitario: it.precioUnitario,
      tipoItem: it.tipoItem,
      calidad: it.tipoItem === 'REPUESTO' && it.calidad ? it.calidad : undefined,
    }));
