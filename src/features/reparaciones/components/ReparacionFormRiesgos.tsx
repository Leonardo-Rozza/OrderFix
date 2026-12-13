import type { ChangeEvent } from 'react';
import type { UseFormRegister } from 'react-hook-form';
import { FormField } from '../../../components/FormField';
import { Select } from '../../../components/Select';
import { CUENTA_LABEL, RIESGO_CUENTA_MSG } from '../../../config/ingreso';
import type { ReparacionFormData } from '../schemas';
import type { CuentaVinculada } from '../types';

interface Props {
  register: UseFormRegister<ReparacionFormData>;
  cuentaVinculada: CuentaVinculada;
  conoceCredenciales: boolean;
  onCuentaVinculadaChange: (event: ChangeEvent<HTMLSelectElement>) => void;
}

/** Riesgos del ingreso: definen garantía limitada y la bandera de cuenta vinculada. */
export const ReparacionFormRiesgos = ({
  register,
  cuentaVinculada,
  conoceCredenciales,
  onCuentaVinculadaChange,
}: Props) => (
  <div className="space-y-3 border-t border-border pt-3.5">
    <div className="text-[12px] font-extrabold uppercase tracking-wide text-text-3">Riesgos del ingreso</div>
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      <label className="flex min-h-11 touch-manipulation items-center gap-2 text-[13.5px] font-semibold text-text-2 sm:min-h-0">
        <input type="checkbox" {...register('mojado')} className="h-5 w-5 shrink-0 accent-[var(--primary)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]" />
        Mojado / cayó al agua
      </label>
      <label className="flex min-h-11 touch-manipulation items-center gap-2 text-[13.5px] font-semibold text-text-2 sm:min-h-0">
        <input type="checkbox" {...register('trabajoEnPlaca')} className="h-5 w-5 shrink-0 accent-[var(--primary)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]" />
        Trabajo en placa
      </label>
      <label className="flex min-h-11 touch-manipulation items-center gap-2 text-[13.5px] font-semibold text-text-2 sm:min-h-0">
        <input type="checkbox" {...register('noTesteableAlIngreso')} className="h-5 w-5 shrink-0 accent-[var(--primary)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]" />
        No testeable al ingreso
      </label>
      <label className="flex min-h-11 touch-manipulation items-center gap-2 text-[13.5px] font-semibold text-text-2 sm:min-h-0">
        <input type="checkbox" {...register('tieneBloqueoPantalla')} className="h-5 w-5 shrink-0 accent-[var(--primary)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]" />
        Tiene bloqueo de pantalla
      </label>
    </div>
    <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2">
      <FormField label="Cuenta vinculada" htmlFor="tieneCuentaVinculada">
        <Select
          id="tieneCuentaVinculada"
          {...register('tieneCuentaVinculada')}
          onChange={onCuentaVinculadaChange}
        >
          {(Object.keys(CUENTA_LABEL) as CuentaVinculada[]).map((k) => (
            <option key={k} value={k}>
              {CUENTA_LABEL[k]}
            </option>
          ))}
        </Select>
      </FormField>
      {cuentaVinculada !== 'NINGUNA' && (
        <label className="flex min-h-11 touch-manipulation items-center gap-2 text-[13.5px] font-semibold text-text-2 sm:mb-2 sm:min-h-0">
          <input type="checkbox" {...register('clienteConoceCredenciales')} className="h-5 w-5 shrink-0 accent-[var(--primary)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]" />
          El cliente conoce las credenciales
        </label>
      )}
    </div>
    {cuentaVinculada !== 'NINGUNA' && !conoceCredenciales && (
      <p className="rounded-lg bg-danger-soft px-3 py-2 text-[12.5px] font-semibold text-danger-fg">
        {RIESGO_CUENTA_MSG}
      </p>
    )}
  </div>
);
