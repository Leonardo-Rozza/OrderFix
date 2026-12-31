import type { ChangeEvent, RefObject } from 'react';
import type { FieldErrors, UseFormRegister } from 'react-hook-form';
import { FormField } from '../../../components/FormField';
import { Select } from '../../../components/Select';
import { inputClass } from '../../../components/ui';
import { AYUDA_ACCESO_EQUIPO, type TipoEquipo } from '../../equipos';
import { MAX, type ReparacionFormData } from '../schemas';
import type { CuentaVinculada } from '../types';
import { ReparacionFormRiesgos } from './ReparacionFormRiesgos';
import { EnteroInput } from '../../../components/CampoFiltrado';
import { registroEntero } from '../../../utils/entero';

export interface TecnicosAsignables {
  activos: { id: number; username: string }[];
  /** Técnico ya asignado que dejó de estar activo (o no figura en la lista). */
  historico: { id: number; nombre: string; inactivo: boolean } | undefined;
  pending: boolean;
  error: boolean;
}

interface Props {
  register: UseFormRegister<ReparacionFormData>;
  errors: FieldErrors<ReparacionFormData>;
  detallesRef: RefObject<HTMLDetailsElement | null>;
  tipoActual: TipoEquipo;
  cuentaVinculada: CuentaVinculada;
  conoceCredenciales: boolean;
  onCuentaVinculadaChange: (event: ChangeEvent<HTMLSelectElement>) => void;
  isAdmin: boolean;
  tecnicos: TecnicosAsignables;
}

/** Bloque plegable "Detalles de ingreso": accesos, riesgos, técnico y garantía. */
export const ReparacionFormDetallesIngreso = ({
  register,
  errors,
  detallesRef,
  tipoActual,
  cuentaVinculada,
  conoceCredenciales,
  onCuentaVinculadaChange,
  isAdmin,
  tecnicos,
}: Props) => (
  <details ref={detallesRef} className="rounded-xl border border-border bg-surface-2 p-4">
    <summary className="-m-2 flex min-h-11 cursor-pointer touch-manipulation items-center rounded-lg p-2 text-[13px] font-extrabold text-text-2 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] sm:min-h-0">
      Detalles de ingreso (opcional)
    </summary>
    <div className="mt-4 space-y-4">
      <p id="ayuda-acceso-equipo" className="text-[12.5px] text-text-3">
        <span className="font-semibold">Datos de acceso opcionales. </span>
        {AYUDA_ACCESO_EQUIPO[tipoActual]} Cambiar el tipo no borra los datos cargados.
      </p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="Patrón de desbloqueo" error={errors.patronDesbloqueo?.message} htmlFor="patronDesbloqueo">
          <input id="patronDesbloqueo" type="text" maxLength={60} autoComplete="off" spellCheck={false} {...register('patronDesbloqueo')} className={inputClass(!!errors.patronDesbloqueo)} placeholder="Ej: L invertida" />
        </FormField>
        <FormField label="PIN / contraseña" error={errors.pinDesbloqueo?.message} htmlFor="pinDesbloqueo">
          <input id="pinDesbloqueo" type="text" maxLength={20} autoComplete="off" spellCheck={false} {...register('pinDesbloqueo')} className={inputClass(!!errors.pinDesbloqueo)} placeholder="Ej: 1234" />
        </FormField>
      </div>
      <FormField label="Accesorios que deja" error={errors.accesorios?.message} htmlFor="accesorios">
        <input id="accesorios" type="text" maxLength={255} {...register('accesorios')} className={inputClass(!!errors.accesorios)} placeholder="Cargador, funda, SIM…" />
      </FormField>
      <FormField label="Condiciones de ingreso" error={errors.condicionesIngreso?.message} htmlFor="condicionesIngreso">
        <textarea id="condicionesIngreso" rows={2} maxLength={500} {...register('condicionesIngreso')} className={`${inputClass(!!errors.condicionesIngreso)} resize-none`} placeholder="Rayones, golpes, etc." />
      </FormField>

      <ReparacionFormRiesgos
          register={register}
          cuentaVinculada={cuentaVinculada}
          conoceCredenciales={conoceCredenciales}
          onCuentaVinculadaChange={onCuentaVinculadaChange}
        />
        <FormField label="Observaciones internas" error={errors.observaciones?.message} htmlFor="observaciones">
        <textarea id="observaciones" rows={2} maxLength={1000} {...register('observaciones')} className={`${inputClass(!!errors.observaciones)} resize-none`} placeholder="Notas privadas (no se muestran al cliente)" />
      </FormField>
      {isAdmin && (
        <FormField label="Técnico asignado" error={errors.tecnicoId?.message} htmlFor="tecnicoId">
          <Select id="tecnicoId" disabled={tecnicos.pending || tecnicos.error} {...register('tecnicoId', { valueAsNumber: true })}>
            <option value="">Sin asignar</option>
            {tecnicos.historico && (
              <option value={tecnicos.historico.id} disabled>
                {tecnicos.historico.nombre} ({tecnicos.historico.inactivo ? 'inactivo' : 'asignación actual'})
              </option>
            )}
            {tecnicos.activos.map((t) => (
              <option key={t.id} value={t.id}>
                {t.username}
              </option>
            ))}
          </Select>
          {tecnicos.error && <p className="mt-1 text-sm text-text-2">No se pudo cargar la lista de técnicos. La asignación actual se conserva.</p>}
        </FormField>
      )}
      <div className="grid grid-cols-1 gap-4 border-t border-border pt-3.5 sm:grid-cols-2">
        <FormField label="Garantía (días)" error={errors.garantiaDias?.message} htmlFor="garantiaDias">
          <EnteroInput
            id="garantiaDias"
            digitos={4}
            minimo={1}
            maximo={3650}
            vacio={90}
            {...register('garantiaDias', registroEntero)}
            hasError={!!errors.garantiaDias}
            placeholder="90 por defecto"
          />
        </FormField>
        <FormField label="Condiciones de garantía" error={errors.garantiaCondiciones?.message} htmlFor="garantiaCondiciones">
          <input
            id="garantiaCondiciones"
            type="text"
            maxLength={MAX.garantiaCondiciones}
            {...register('garantiaCondiciones')}
            className={inputClass(!!errors.garantiaCondiciones)}
            placeholder="Ej: cubre solo el repuesto cambiado"
          />
        </FormField>
      </div>
    </div>
  </details>
);
