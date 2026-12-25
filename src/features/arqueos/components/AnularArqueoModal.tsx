import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { getApiErrorBody } from '../../../api/errors';
import { FormField } from '../../../components/FormField';
import { inputClass } from '../../../components/ui';
import { getErrorMessage, showError, showSuccess } from '../../../utils/toast';
import { anulacionSchema, MOTIVO_MAX, type AnulacionForm } from '../../salidas/schemas';
import { useAnularArqueoMutation } from '../api/arqueos.mutations';
import type { Arqueo } from '../types';
import { FormModal } from './FormModal';

/** Anula el último conteo: queda en el historial con el motivo y la caja vuelve a contar desde el anterior. */
export const AnularArqueoModal = ({ arqueo, onClose, onAnulado }: { arqueo: Arqueo; onClose: () => void; onAnulado: () => void }) => {
  const anular = useAnularArqueoMutation();
  const { register, handleSubmit, formState: { errors, isDirty } } = useForm<AnulacionForm>({
    resolver: zodResolver(anulacionSchema), defaultValues: { motivo: '' },
  });
  const esInicio = arqueo.tipo === 'INICIO';

  const enviar = async ({ motivo }: AnulacionForm) => {
    try {
      await anular.mutateAsync({ id: arqueo.id, motivo });
      showSuccess(esInicio ? 'Inicio de caja anulado' : 'Cierre de caja anulado');
    } catch (error) {
      const { code } = getApiErrorBody(error) ?? {};
      // Un 403 ya lo avisa el cliente de la API.
      if (code !== 'ARQUEO_ANULAR_SOLO_ADMIN') showError(getErrorMessage(error, 'No se pudo anular. Probá de nuevo.'));
      // Otra persona se adelantó: ya se vuelve a leer y no hay nada más que hacer acá.
      if (code !== 'ARQUEO_YA_ANULADO' && code !== 'ARQUEO_NO_ES_EL_ULTIMO') return;
    }
    onAnulado();
  };

  return (
    <FormModal
      id="caja-anulacion-form"
      title={esInicio ? 'Anular inicio de caja' : 'Anular cierre de caja'}
      accion="Anular"
      enviando="Anulando…"
      peligro
      isDirty={isDirty}
      isPending={anular.isPending}
      onSubmit={handleSubmit(enviar)}
      onClose={onClose}
    >
      <p className="rounded-lg bg-surface-2 px-3 py-2.5 text-[13px] text-text-2">
        Queda en el historial como anulado y la caja vuelve a contar desde el conteo anterior{esInicio ? '. Si no hay uno, queda sin empezar.' : ', con todo lo registrado desde entonces.'}
      </p>
      <FormField label="Motivo" required error={errors.motivo?.message} htmlFor="caja-motivo">
        <textarea id="caja-motivo" rows={2} maxLength={MOTIVO_MAX} {...register('motivo')} className={`${inputClass(!!errors.motivo)} resize-none`} placeholder="Ej: conté mal" />
      </FormField>
    </FormModal>
  );
};
