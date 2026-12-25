import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { getApiErrorBody } from '../../../api/errors';
import { FormField } from '../../../components/FormField';
import { inputClass } from '../../../components/ui';
import { formatMoney } from '../../../utils/format';
import { getErrorMessage, showSuccess } from '../../../utils/toast';
import { OpcionesTocables } from '../../salidas/components/OpcionesTocables';
import { useCerrarCajaMutation } from '../api/arqueos.mutations';
import { restar, resultado } from '../cuenta';
import { cierreSchema, NOTA_MAX, type CierreForm } from '../schemas';
import type { Arqueo } from '../types';
import { FormModal } from './FormModal';
import { MontoField } from './MontoField';

const QUEDA = [{ key: 'TODO', label: 'Todo lo que conté' }, { key: 'PARTE', label: 'Una parte' }] as const;

interface Props {
  /** Lo que tendría que haber; null para un empleado, que cuenta sin saberlo. */
  esperado: number | null;
  /** Vuelve a leer la caja y dice cuánto tendría que haber ahora. */
  releer: () => Promise<number | null>;
  onClose: () => void;
}

const avisoDe = ({ contado, diferencia }: Arqueo) => (diferencia === null
  ? `Caja cerrada con ${formatMoney(contado)} contados`
  : `Caja cerrada. ${resultado(diferencia).texto}`);

export const CerrarCajaModal = ({ esperado, releer, onClose }: Props) => {
  const cerrar = useCerrarCajaMutation();
  // La misma en cada reintento: si la primera entró, no se repite.
  const [operacionId] = useState(() => crypto.randomUUID());
  // Fijo mientras se cuenta: el servidor avisa si en el medio hubo otro movimiento.
  const [enPantalla, setEnPantalla] = useState(esperado);
  const [fallo, setFallo] = useState<string | null>(null);
  const { register, control, handleSubmit, formState: { errors, isDirty } } = useForm<CierreForm>({
    resolver: zodResolver(cierreSchema), defaultValues: { queda: 'TODO', nota: '' },
  });
  const [contado, queda, dejado] = useWatch({ control, name: ['contado', 'queda', 'dejado'] });
  const diferencia = enPantalla !== null && contado !== undefined ? restar(contado, enPantalla) : null;
  const retira = queda === 'PARTE' && contado !== undefined && dejado !== undefined ? restar(contado, dejado) : 0;

  const enviar = async (datos: CierreForm) => {
    setFallo(null);
    try {
      const cierre = await cerrar.mutateAsync({
        operacionId,
        contado: datos.contado,
        ...(datos.queda === 'PARTE' ? { dejado: datos.dejado } : {}),
        ...(datos.nota ? { nota: datos.nota } : {}),
        ...(enPantalla !== null ? { esperado: enPantalla } : {}),
      });
      showSuccess(avisoDe(cierre));
      onClose();
    } catch (error) {
      const code = getApiErrorBody(error)?.code;
      const ahora = code === 'ARQUEO_CAMBIO' ? await releer() : null;
      if (ahora !== null) {
        setEnPantalla(ahora);
        setFallo(`Hubo un movimiento de efectivo mientras contabas. Ahora tendría que haber ${formatMoney(ahora)}. Revisalo y cerrá la caja de nuevo.`);
      } else {
        setFallo(code
          ? getErrorMessage(error, 'No se pudo cerrar la caja. Probá de nuevo.')
          : 'No pudimos confirmar si se cerró. Probá de nuevo: si ya había entrado, no se repite.');
      }
    }
  };

  return (
    <FormModal
      id="caja-cierre-form"
      title="Cerrar caja"
      accion="Cerrar caja"
      enviando="Cerrando…"
      isDirty={isDirty}
      isPending={cerrar.isPending}
      onSubmit={handleSubmit(enviar)}
      onClose={onClose}
      fallo={fallo}
    >
      {enPantalla !== null && (
        <p className="flex items-baseline justify-between gap-4 rounded-lg bg-surface-2 px-3 py-2.5 text-[13px] text-text-2">
          Tendría que haber <strong className="shrink-0 font-mono text-[14.5px] text-text">{formatMoney(enPantalla)}</strong>
        </p>
      )}
      <div className="space-y-2">
        <MontoField control={control} name="contado" id="caja-contado" label="¿Cuánto efectivo contaste?" error={errors.contado?.message} />
        {diferencia !== null && (
          <p role="status" className={`text-[14px] font-extrabold ${resultado(diferencia).tono}`}>{resultado(diferencia).texto}</p>
        )}
      </div>
      <Controller control={control} name="queda" render={({ field }) => <OpcionesTocables titulo="¿Cuánto queda en la caja?" field={field} opciones={QUEDA} />} />
      {queda === 'PARTE' && (
        <div className="space-y-2">
          <MontoField control={control} name="dejado" id="caja-dejado" label="¿Cuánto dejás?" error={errors.dejado?.message} />
          {retira > 0 && (
            <p className="rounded-lg bg-surface-2 px-3 py-2.5 text-[13px] text-text-2">
              Retirás {formatMoney(retira)}. No lo cargues después en Salidas, porque se restaría dos veces.
            </p>
          )}
        </div>
      )}
      <FormField label="Nota (opcional)" error={errors.nota?.message} htmlFor="caja-nota">
        <input id="caja-nota" type="text" autoComplete="off" maxLength={NOTA_MAX} {...register('nota')} className={inputClass(!!errors.nota)} placeholder="Ej: faltó anotar un cobro" />
      </FormField>
    </FormModal>
  );
};
