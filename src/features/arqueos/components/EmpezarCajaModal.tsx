import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { getApiErrorBody } from '../../../api/errors';
import { formatMoney } from '../../../utils/format';
import { getErrorMessage, showSuccess } from '../../../utils/toast';
import { useEmpezarCajaMutation } from '../api/arqueos.mutations';
import { inicioSchema, type InicioForm } from '../schemas';
import { FormModal } from './FormModal';
import { MontoField } from './MontoField';

/** Dice cuánto hay ahora. Sirve para la primera vez y para volver a empezar si la cuenta dejó de servir. */
export const EmpezarCajaModal = ({ deNuevo, onClose }: { deNuevo: boolean; onClose: () => void }) => {
  const empezar = useEmpezarCajaMutation();
  // La misma en cada reintento: si la primera entró, no se repite.
  const [operacionId] = useState(() => crypto.randomUUID());
  const [fallo, setFallo] = useState<string | null>(null);
  const { control, handleSubmit, formState: { errors, isDirty } } = useForm<InicioForm>({ resolver: zodResolver(inicioSchema) });

  const enviar = async ({ contado }: InicioForm) => {
    setFallo(null);
    try {
      await empezar.mutateAsync({ operacionId, contado });
      showSuccess(`La caja empieza con ${formatMoney(contado)}`);
      onClose();
    } catch (error) {
      setFallo(getApiErrorBody(error)?.code
        ? getErrorMessage(error, 'No se pudo guardar. Probá de nuevo.')
        : 'No pudimos confirmar si se guardó. Probá de nuevo: si ya había entrado, no se repite.');
    }
  };

  return (
    <FormModal
      id="caja-inicio-form"
      title={deNuevo ? 'Empezar de nuevo' : 'Empezar a usar el cierre de caja'}
      accion={deNuevo ? 'Empezar de nuevo' : 'Empezar'}
      enviando="Guardando…"
      isDirty={isDirty}
      isPending={empezar.isPending}
      onSubmit={handleSubmit(enviar)}
      onClose={onClose}
      fallo={fallo}
    >
      <p className="rounded-lg bg-surface-2 px-3 py-2.5 text-[13px] text-text-2">
        {deNuevo
          ? 'Lo registrado desde el último conteo deja de contarse en la caja, sin decir si faltó o sobró. Los cierres anteriores siguen en el historial.'
          : 'Contá los billetes y las monedas que hay ahora. Desde este momento se suma lo que cobres y se resta lo que salga en efectivo.'}
      </p>
      <MontoField control={control} name="contado" id="caja-inicio-contado" label="¿Cuánto efectivo hay ahora?" error={errors.contado?.message} />
    </FormModal>
  );
};
