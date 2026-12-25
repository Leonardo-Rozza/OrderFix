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
import { conLoAnterior, restar, resultado } from '../cuenta';
import { cierreSchema, NOTA_MAX, type CierreForm } from '../schemas';
import type { CajaActual } from '../types';
import { FormModal } from './FormModal';
import { MontoField } from './MontoField';

const QUEDA = [{ key: 'TODO', label: 'Todo lo que conté' }, { key: 'PARTE', label: 'Una parte' }] as const;

interface Props {
  caja: CajaActual;
  /** Vuelve a leer la caja, por si hubo un movimiento mientras se contaba. */
  releer: () => Promise<CajaActual | undefined>;
  onClose: () => void;
}

export const CerrarCajaModal = ({ caja, releer, onClose }: Props) => {
  const cerrar = useCerrarCajaMutation();
  // La misma en cada reintento: si la primera entró, no se repite.
  const [operacionId] = useState(() => crypto.randomUUID());
  // Fijo mientras se cuenta: el servidor avisa si en el medio hubo otro movimiento.
  const [enPantalla, setEnPantalla] = useState(caja);
  const esperado = enPantalla.esperado ?? 0;
  const [fallo, setFallo] = useState<string | null>(null);
  const { register, control, handleSubmit, formState: { errors, isDirty } } = useForm<CierreForm>({
    resolver: zodResolver(cierreSchema), defaultValues: { queda: 'TODO', nota: '' },
  });
  const [contado, queda, dejado] = useWatch({ control, name: ['contado', 'queda', 'dejado'] });
  const diferencia = contado === undefined ? null : restar(contado, esperado);
  const anterior = diferencia === null ? null : conLoAnterior(diferencia, enPantalla.diferenciaAcumulada ?? 0);
  const retira = queda === 'PARTE' && contado !== undefined && dejado !== undefined ? restar(contado, dejado) : 0;

  const enviar = async (datos: CierreForm) => {
    setFallo(null);
    try {
      const cierre = await cerrar.mutateAsync({
        operacionId,
        contado: datos.contado,
        ...(datos.queda === 'PARTE' ? { dejado: datos.dejado } : {}),
        ...(datos.nota ? { nota: datos.nota } : {}),
        esperado,
      });
      showSuccess(`Caja cerrada. ${resultado(cierre.diferencia ?? 0).texto}`);
      onClose();
    } catch (error) {
      const code = getApiErrorBody(error)?.code;
      const ahora = code === 'ARQUEO_CAMBIO' ? await releer() : undefined;
      if (ahora?.iniciado) {
        setEnPantalla(ahora);
        setFallo(`Hubo un movimiento de efectivo mientras contabas. Ahora tendría que haber ${formatMoney(ahora.esperado)}. Revisalo y cerrá la caja de nuevo.`);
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
      <p className="flex items-baseline justify-between gap-4 rounded-lg bg-surface-2 px-3 py-2.5 text-[13px] text-text-2">
        Tendría que haber <strong className="shrink-0 font-mono text-[14.5px] text-text">{formatMoney(esperado)}</strong>
      </p>
      <div className="space-y-2">
        <MontoField control={control} name="contado" id="caja-contado" label="¿Cuánto efectivo contaste?" error={errors.contado?.message} />
        {diferencia !== null && (
          <div role="status">
            <p className={`text-[14px] font-extrabold ${resultado(diferencia).tono}`}>{resultado(diferencia).texto}</p>
            {anterior && <p className="mt-0.5 text-[13px] text-text-2">{anterior}</p>}
          </div>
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
      <FormField label={diferencia ? '¿Qué pasó? (opcional)' : 'Nota (opcional)'} error={errors.nota?.message} htmlFor="caja-nota">
        <input id="caja-nota" type="text" autoComplete="off" maxLength={NOTA_MAX} {...register('nota')} className={inputClass(!!errors.nota)} placeholder="Ej: me lo había llevado sin querer" />
      </FormField>
    </FormModal>
  );
};
