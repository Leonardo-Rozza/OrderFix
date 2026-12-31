import { z } from 'zod';
import { ESTADOS } from '../../config/estados';
import { esTelefonoValido, MENSAJE_TELEFONO_INVALIDO, TELEFONO_MAX } from '../../utils/telefono';
import { dateInputError } from '../../utils/dateInput';
import { errorDeMonto } from '../../components/repuestoSchema';
import { TIPOS_EQUIPO } from '../equipos';
import type { EstadoReparacion } from './types';
import { texto, textoExacto, textoLargo } from '../../utils/texto';

/** Largos máximos: los mismos @Size del backend (un texto más largo nunca llega a enviarse). */
export const MAX = {
  nombre: 60, marca: 60, modelo: 60, descripcion: 255, patron: 60, pin: 20,
  accesorios: 255, condiciones: 500, observaciones: 1000, garantiaCondiciones: 1000,
} as const;

export const num = (v: number | '' | undefined): number | undefined =>
  v === '' || v === undefined || Number.isNaN(v) ? undefined : v;

export const reparacionFormSchema = z
  .object({
    modo: z.enum(['nuevo', 'existente']),
    equipoId: z.union([z.number(), z.nan()]).optional(),
    equipoTipo: z.enum(TIPOS_EQUIPO),
    // Cliente nuevo (datos mínimos)
    clienteNombre: texto(MAX.nombre).optional(),
    clienteApellido: texto(MAX.nombre).optional(),
    clienteTelefono: texto(TELEFONO_MAX).optional(),
    // Equipo nuevo (datos mínimos)
    marca: texto(MAX.marca).optional(),
    modelo: texto(MAX.modelo).optional(),
    // Reparación
    descripcionProblema: textoLargo(MAX.descripcion).min(1, 'Describí el problema'),
    // Derivado de la config para no desincronizarse cuando se agreguen estados.
    estado: z.enum(Object.keys(ESTADOS) as [EstadoReparacion, ...EstadoReparacion[]]),
    precioEstimado: z.union([z.number().min(0), z.nan(), z.literal('')]).optional(),
    precioFinal: z.union([z.number().min(0), z.nan(), z.literal('')]).optional(),
    fechaIngreso: z.string().optional().refine((value) => !value || !dateInputError(value), 'Ingresá una fecha válida en formato dd/mm/aaaa.'),
    fechaEstimadaEntrega: z.string().optional().refine((value) => !value || !dateInputError(value), 'Ingresá una fecha válida en formato dd/mm/aaaa.'),
    // Orden de trabajo ampliada (opcional)
    patronDesbloqueo: textoExacto(MAX.patron).optional(),
    pinDesbloqueo: textoExacto(MAX.pin).optional(),
    accesorios: texto(MAX.accesorios).optional(),
    condicionesIngreso: textoLargo(MAX.condiciones).optional(),
    observaciones: textoLargo(MAX.observaciones).optional(),
    tecnicoId: z.union([z.number(), z.nan()]).optional(),
    // Riesgos del ingreso (contrato §4.5)
    mojado: z.boolean(),
    trabajoEnPlaca: z.boolean(),
    noTesteableAlIngreso: z.boolean(),
    tieneBloqueoPantalla: z.boolean(),
    tieneCuentaVinculada: z.enum(['NINGUNA', 'ICLOUD', 'GOOGLE', 'OTRA']),
    clienteConoceCredenciales: z.boolean(),
    // Garantía (opcional: si no se manda, el backend usa su default al entregar)
    garantiaDias: z.union([z.number().min(1, 'Mín. 1').max(3650, 'Máx. 3650 días (10 años)').refine(Number.isInteger, 'Ingresá días enteros'), z.nan(), z.literal('')]).optional(),
    garantiaCondiciones: textoLargo(MAX.garantiaCondiciones).optional(),
  })
  .superRefine((val, ctx) => {
    if (val.modo === 'existente') {
      if (!val.equipoId || Number.isNaN(val.equipoId)) ctx.addIssue({ path: ['equipoId'], code: 'custom', message: 'Seleccioná un equipo' });
    } else {
      if (!val.clienteNombre?.trim()) ctx.addIssue({ path: ['clienteNombre'], code: 'custom', message: 'Nombre requerido' });
      if (!val.clienteTelefono?.trim()) ctx.addIssue({ path: ['clienteTelefono'], code: 'custom', message: 'Teléfono requerido' });
      else if (!esTelefonoValido(val.clienteTelefono)) ctx.addIssue({ path: ['clienteTelefono'], code: 'custom', message: MENSAJE_TELEFONO_INVALIDO });
      if (!val.marca?.trim()) ctx.addIssue({ path: ['marca'], code: 'custom', message: 'Marca requerida' });
      if (!val.modelo?.trim()) ctx.addIssue({ path: ['modelo'], code: 'custom', message: 'Modelo requerido' });
    }
    // Entregar exige precio final (0 vale: garantías y trabajos sin cargo).
    if (val.estado === 'ENTREGADO' && num(val.precioFinal) === undefined) {
      ctx.addIssue({ path: ['precioFinal'], code: 'custom', message: 'Cargá el precio final para entregar. Usá $0 si no se cobra.' });
    }
  });
export type ReparacionFormData = z.infer<typeof reparacionFormSchema>;

/** Costo por unidad de un repuesto ya cargado: obligatorio, y 0 es un costo válido. */
export const MENSAJE_COSTO_REQUERIDO = 'Ingresá el costo. Si no te costó nada, poné 0.';

export const costoRepuestoSchema = z.object({
  costo: z.union([z.number(), z.nan(), z.literal('')]),
}).superRefine(({ costo }, ctx) => {
  if (typeof costo !== 'number' || Number.isNaN(costo)) {
    ctx.addIssue({ code: 'custom', path: ['costo'], message: MENSAJE_COSTO_REQUERIDO });
    return;
  }
  const message = errorDeMonto(costo);
  if (message) ctx.addIssue({ code: 'custom', path: ['costo'], message });
});

export type CostoRepuestoFormData = z.infer<typeof costoRepuestoSchema>;
