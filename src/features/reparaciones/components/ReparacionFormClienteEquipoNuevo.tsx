import type { FieldErrors, UseFormRegister } from 'react-hook-form';
import { FormField } from '../../../components/FormField';
import { TelefonoWhatsappAyuda } from '../../../components/TelefonoWhatsappAyuda';
import { Select } from '../../../components/Select';
import { inputClass } from '../../../components/ui';
import { TELEFONO_MAX } from '../../../utils/telefono';
import { TIPOS_EQUIPO, TIPO_EQUIPO_LABEL } from '../../equipos';
import { MAX, type ReparacionFormData } from '../schemas';

interface Props {
  register: UseFormRegister<ReparacionFormData>;
  errors: FieldErrors<ReparacionFormData>;
  blocking: boolean;
  telefono?: string;
}

/** Ingreso rápido: datos mínimos del cliente y del equipo nuevos. */
export const ReparacionFormClienteEquipoNuevo = ({ register, errors, blocking, telefono }: Props) => (
  <div className="space-y-4 rounded-xl border border-border bg-surface-2 p-4">
    <div className="text-[12px] font-extrabold uppercase tracking-wide text-text-3">Cliente</div>
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <FormField label="Nombre" required error={errors.clienteNombre?.message} htmlFor="clienteNombre">
        <input id="clienteNombre" type="text" maxLength={MAX.nombre} {...register('clienteNombre')} className={inputClass(!!errors.clienteNombre)} placeholder="Ej: Juan" />
      </FormField>
      <FormField label="Apellido" error={errors.clienteApellido?.message} htmlFor="clienteApellido">
        <input id="clienteApellido" type="text" maxLength={MAX.nombre} {...register('clienteApellido')} className={inputClass(!!errors.clienteApellido)} placeholder="Opcional" />
      </FormField>
    </div>
    <FormField label="Teléfono" required error={errors.clienteTelefono?.message} htmlFor="clienteTelefono">
      <input id="clienteTelefono" type="tel" maxLength={TELEFONO_MAX} {...register('clienteTelefono')} className={inputClass(!!errors.clienteTelefono)} placeholder="+54 9 11 5555-1234" />
    </FormField>
    <TelefonoWhatsappAyuda value={telefono} />

    <div className="pt-1 text-[12px] font-extrabold uppercase tracking-wide text-text-3">Equipo</div>
    <FormField label="Tipo de equipo" error={errors.equipoTipo?.message} htmlFor="equipoTipo">
      <Select id="equipoTipo" {...register('equipoTipo')} hasError={!!errors.equipoTipo} disabled={blocking}>
        {TIPOS_EQUIPO.map((tipo) => <option key={tipo} value={tipo}>{TIPO_EQUIPO_LABEL[tipo]}</option>)}
      </Select>
    </FormField>
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <FormField label="Marca" required error={errors.marca?.message} htmlFor="marca">
        <input id="marca" type="text" maxLength={MAX.marca} {...register('marca')} className={inputClass(!!errors.marca)} placeholder="Ej: Apple" />
      </FormField>
      <FormField label="Modelo" required error={errors.modelo?.message} htmlFor="modelo">
        <input id="modelo" type="text" maxLength={MAX.modelo} {...register('modelo')} className={inputClass(!!errors.modelo)} placeholder="Modelo del equipo" />
      </FormField>
    </div>

    <p className="text-[12px] text-text-3">
      Con esto alcanza para abrir la reparación. Si el teléfono ya existe, la reparación se suma a ese cliente. El resto
      (email, dirección, serie / IMEI, color…) lo completás después desde Clientes y Equipos.
    </p>
  </div>
);
